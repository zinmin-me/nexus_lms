import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { User, UserRole } from '../user/user.entity';
import { Course } from '../course/course.entity';
import { InstructorEarning } from './instructor-earning.entity';
import { InstructorPayout } from './instructor-payout.entity';
import { InstructorCommission } from './instructor-commission.entity';
import { AdminAuditLog, AuditAction } from '../admin/admin-audit-log.entity';

@Injectable()
export class AdminInstructorService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Course) private readonly courses: Repository<Course>,
    @InjectRepository(InstructorEarning)
    private readonly earnings: Repository<InstructorEarning>,
    @InjectRepository(InstructorPayout)
    private readonly payouts: Repository<InstructorPayout>,
    @InjectRepository(InstructorCommission)
    private readonly commissions: Repository<InstructorCommission>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogs: Repository<AdminAuditLog>,
    private readonly config: ConfigService,
  ) {}

  async list(): Promise<
    Array<{
      id: string;
      name: string;
      email: string;
      status: 'active' | 'suspended';
      coursesCount: number;
      totalEarnings: number;
      joinedAt: Date;
      platformCommission: number;
    }>
  > {
    const instructors = await this.users.find({
      where: { role: UserRole.INSTRUCTOR, deletedAt: IsNull() },
    });

    const results: Array<{
      id: string;
      name: string;
      email: string;
      status: 'active' | 'suspended';
      coursesCount: number;
      totalEarnings: number;
      joinedAt: Date;
      platformCommission: number;
    }> = [];

    const defaultCommission = Number(
      this.config.get<string>('app.platformCommissionPercent', '30'),
    );

    for (const u of instructors) {
      const [courses, earnings, commission] = await Promise.all([
        this.courses.count({
          where: { instructorId: u.id, deletedAt: IsNull() },
        }),
        this.earnings.find({ where: { instructorId: u.id } }),
        this.commissions.findOne({ where: { instructorId: u.id } }),
      ]);

      const totalEarnings = earnings.reduce(
        (sum, e) => sum + Number(e.instructorEarning),
        0,
      );

      results.push({
        id: u.id,
        name: u.fullName || u.email,
        email: u.email,
        status: u.isActive ? 'active' : 'suspended',
        coursesCount: courses,
        totalEarnings,
        joinedAt: u.createdAt,
        platformCommission: commission
          ? Number(commission.commissionRate)
          : defaultCommission,
      });
    }

    return results.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );
  }

  async getDetails(instructorId: string) {
    const user = await this.users.findOne({
      where: { id: instructorId, role: UserRole.INSTRUCTOR, deletedAt: IsNull() },
    });
    if (!user) throw new NotFoundException('Instructor not found');

    const [courses, earnings, payouts, commission, audits] =
      await Promise.all([
        this.courses.find({
          where: { instructorId, deletedAt: IsNull() },
        }),
        this.earnings.find({ where: { instructorId } }),
        this.payouts.find({
          where: { instructorId, deletedAt: IsNull() },
          order: { createdAt: 'DESC' },
        }),
        this.commissions.findOne({ where: { instructorId } }),
        this.auditLogs.find({
          where: { targetUserId: instructorId },
          order: { createdAt: 'DESC' },
          take: 50,
        }),
      ]);

    const totalEarned = earnings.reduce(
      (sum, e) => sum + Number(e.instructorEarning),
      0,
    );

    return {
      instructor: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
      courses,
      earningsSummary: {
        totalEarned,
        earningsCount: earnings.length,
      },
      payouts,
      commissionOverride: commission
        ? Number(commission.commissionRate)
        : null,
      audits,
    };
  }

  async suspend(instructorId: string, reason: string, adminId: string) {
    const user = await this.users.findOne({
      where: { id: instructorId, role: UserRole.INSTRUCTOR, deletedAt: IsNull() },
    });
    if (!user) throw new NotFoundException('Instructor not found');
    if (!user.isActive) {
      throw new BadRequestException('Instructor is already suspended');
    }

    user.isActive = false;
    user.deactivationReason = reason;
    await this.users.save(user);

    // Hide their courses from catalog by archiving them
    await this.courses.update(
      { instructorId, deletedAt: IsNull() },
      { status: 'archived' as any },
    );

    await this.auditLogs.save(
      this.auditLogs.create({
        adminId,
        targetUserId: instructorId,
        action: AuditAction.INSTRUCTOR_SUSPENDED,
        description: `Instructor suspended: ${user.email}`,
        metadata: { reason },
      }),
    );

    return { success: true };
  }

  async activate(instructorId: string, adminId: string) {
    const user = await this.users.findOne({
      where: { id: instructorId, role: UserRole.INSTRUCTOR, deletedAt: IsNull() },
    });
    if (!user) throw new NotFoundException('Instructor not found');
    if (user.isActive) {
      throw new BadRequestException('Instructor is already active');
    }

    user.isActive = true;
    user.deactivationReason = null;
    await this.users.save(user);

    await this.auditLogs.save(
      this.auditLogs.create({
        adminId,
        targetUserId: instructorId,
        action: AuditAction.INSTRUCTOR_REACTIVATED,
        description: `Instructor reactivated: ${user.email}`,
      }),
    );

    return { success: true };
  }

  async updateCommission(
    instructorId: string,
    commissionRate: number,
    adminId: string,
  ) {
    if (commissionRate < 0 || commissionRate > 100) {
      throw new BadRequestException('Commission rate must be between 0 and 100');
    }

    const user = await this.users.findOne({
      where: { id: instructorId, role: UserRole.INSTRUCTOR, deletedAt: IsNull() },
    });
    if (!user) throw new NotFoundException('Instructor not found');

    let existing = await this.commissions.findOne({ where: { instructorId } });
    if (existing) {
      existing.commissionRate = commissionRate;
      existing.createdByAdminId = adminId;
      await this.commissions.save(existing);
    } else {
      existing = await this.commissions.save(
        this.commissions.create({
          instructorId,
          commissionRate,
          createdByAdminId: adminId,
        }),
      );
    }

    await this.auditLogs.save(
      this.auditLogs.create({
        adminId,
        targetUserId: instructorId,
        action: AuditAction.INSTRUCTOR_COMMISSION_CHANGED,
        description: `Instructor commission set to ${commissionRate}% for ${user.email}`,
        metadata: { commissionRate },
      }),
    );

    return existing;
  }
}

