import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, DataSource } from 'typeorm';
import { User, UserRole } from '../user/user.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';
import { WalletService } from '../wallet/wallet.service';
import { AdminAuditLog, AuditAction } from '../admin/admin-audit-log.entity';
import { WalletTransactionSource } from '../wallet/wallet-transaction.entity';
import { LessonProgress } from './lesson-progress.entity';
import { UserSession } from './user-session.entity';

@Injectable()
export class AdminStudentService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogs: Repository<AdminAuditLog>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(UserSession)
    private readonly sessions: Repository<UserSession>,
    private readonly walletService: WalletService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Get all students with summary stats
   */
  async getAllStudents(filters?: {
    status?: 'active' | 'suspended' | 'banned';
    search?: string;
  }) {
    const queryBuilder = this.users
      .createQueryBuilder('user')
      .where('user.role = :role', { role: UserRole.STUDENT })
      .andWhere('user.deletedAt IS NULL');

    if (filters?.status) {
      if (filters.status === 'active') {
        queryBuilder.andWhere('user.isActive = :isActive', { isActive: true });
      } else {
        queryBuilder.andWhere('user.isActive = :isActive', { isActive: false });
      }
    }

    if (filters?.search) {
      queryBuilder.andWhere(
        '(user.email ILIKE :search OR user.fullName ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    const students = await queryBuilder
      .orderBy('user.createdAt', 'DESC')
      .getMany();

    // Get enrollment counts and last login for each student
    const studentsWithStats = await Promise.all(
      students.map(async (student) => {
        const enrollmentCount = await this.enrollments.count({
          where: {
            studentId: student.id,
            deletedAt: IsNull(),
            status: EnrollmentStatus.ACTIVE,
          },
        });

        // Get last login from any session (not just active ones)
        // Use query builder to handle NULL values properly
        const lastSession = await this.sessions
          .createQueryBuilder('session')
          .where('session.userId = :userId', { userId: student.id })
          .orderBy('session.lastActivityAt', 'DESC', 'NULLS LAST')
          .addOrderBy('session.createdAt', 'DESC')
          .getOne();

        // If no lastActivityAt, try createdAt
        const lastLogin = lastSession?.lastActivityAt || lastSession?.createdAt || null;

        return {
          id: student.id,
          email: student.email,
          fullName: student.fullName,
          isActive: student.isActive,
          deactivationReason: student.deactivationReason,
          // Legacy single balance (kept for backward compatibility, assumes USDT)
          walletBalance: Number(student.walletBalance),
          // Multi-currency wallet balances
          walletBalanceByCurrency: {
            MMK: Number((student as any).walletBalanceMMK || 0),
            Baht: Number((student as any).walletBalanceBaht || 0),
            USDT: Number((student as any).walletBalanceUSDT || 0),
          },
          enrollmentCount,
          lastLogin: lastLogin ? new Date(lastLogin) : undefined,
          createdAt: student.createdAt,
        };
      }),
    );

    return studentsWithStats;
  }

  /**
   * Get student details with full information
   */
  async getStudentDetails(studentId: string) {
    const student = await this.users.findOne({
      where: { id: studentId, role: UserRole.STUDENT, deletedAt: IsNull() },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    // Get enrollments with course details
    const enrollments = await this.enrollments.find({
      where: { studentId, deletedAt: IsNull() },
      relations: ['course', 'course.instructor', 'course.category'],
      order: { createdAt: 'DESC' },
    });

    // Get wallet transactions
    const walletTransactions = await this.walletService.getTransactions(
      studentId,
    );

    // Get manual payment requests
    // Note: This would require importing ManualPayment module
    // For now, we'll skip this and add it later if needed

    // Get recent sessions
    const recentSessions = await this.sessions.find({
      where: { userId: studentId },
      order: { createdAt: 'DESC' },
      take: 10,
    });

    return {
      id: student.id,
      email: student.email,
      fullName: student.fullName,
      isActive: student.isActive,
      deactivationReason: student.deactivationReason,
      // Legacy single balance (kept for backward compatibility, assumes USDT)
      walletBalance: Number(student.walletBalance),
      // Multi-currency wallet balances for details view
      walletBalanceByCurrency: {
        MMK: Number((student as any).walletBalanceMMK || 0),
        Baht: Number((student as any).walletBalanceBaht || 0),
        USDT: Number((student as any).walletBalanceUSDT || 0),
      },
      enrollments: enrollments.map((e) => ({
        id: e.id,
        courseId: e.courseId,
        courseTitle: e.course.title,
        courseInstructor: e.course.instructor.fullName || e.course.instructor.email,
        status: e.status,
        progress: e.progress,
        createdAt: e.createdAt,
        lastAccessedAt: e.lastAccessedAt,
      })),
      walletTransactions,
      recentSessions: recentSessions.map((s) => ({
        id: s.id,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        isActive: s.isActive,
        createdAt: s.createdAt,
        lastActivityAt: s.lastActivityAt,
      })),
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
    };
  }

  /**
   * Suspend or activate student account
   */
  async updateStudentStatus(
    studentId: string,
    adminId: string,
    isActive: boolean,
    reason?: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const student = await manager.findOne(User, {
        where: { id: studentId, role: UserRole.STUDENT, deletedAt: IsNull() },
      });

      if (!student) {
        throw new NotFoundException(`Student with ID ${studentId} not found`);
      }

      student.isActive = isActive;
      student.deactivationReason = isActive ? null : (reason || null);
      const saved = await manager.save(User, student);

      // Invalidate all active sessions if suspending
      if (!isActive) {
        await manager.update(
          UserSession,
          { userId: studentId, isActive: true },
          { isActive: false },
        );
      }

      // Log audit
      await manager.save(AdminAuditLog, {
        adminId,
        action: AuditAction.USER_STATUS_CHANGED,
        targetUserId: studentId,
        description: `Student account ${isActive ? 'activated' : 'suspended'}. Reason: ${reason || 'N/A'}`,
        metadata: { isActive, reason },
      });

      return saved;
    });
  }

  /**
   * Adjust student wallet balance
   */
  async adjustWallet(
    studentId: string,
    adminId: string,
    amount: number,
    reason: string,
    currency: 'MMK' | 'Baht' | 'USDT' = 'USDT',
  ) {
    if (!reason || reason.trim() === '') {
      throw new BadRequestException('Reason is required for wallet adjustments');
    }

    const student = await this.users.findOne({
      where: { id: studentId, role: UserRole.STUDENT, deletedAt: IsNull() },
    });

    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    // Wallet service handles its own transaction and audit logging
    await this.walletService.adjustBalance(adminId, studentId, amount, reason, currency);

    // Reload student to get updated balance
    const updated = await this.users.findOne({
      where: { id: studentId },
    });

    const balanceField = currency === 'MMK' ? 'walletBalanceMMK' : currency === 'Baht' ? 'walletBalanceBaht' : 'walletBalanceUSDT';
    return {
      id: updated!.id,
      walletBalance: Number(updated![balanceField] || 0),
      currency,
    };
  }

  /**
   * Manually enroll student in a course
   */
  async enrollStudent(
    studentId: string,
    courseId: string,
    adminId: string,
    freeAccess = false,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const student = await manager.findOne(User, {
        where: { id: studentId, role: UserRole.STUDENT, deletedAt: IsNull() },
      });

      if (!student) {
        throw new NotFoundException(`Student with ID ${studentId} not found`);
      }

      const course = await manager.findOne(Course, {
        where: { id: courseId, deletedAt: IsNull() },
      });

      if (!course) {
        throw new NotFoundException(`Course with ID ${courseId} not found`);
      }

      // Check if already enrolled
      const existing = await manager.findOne(Enrollment, {
        where: {
          studentId,
          courseId,
          deletedAt: IsNull(),
        },
      });

      if (existing) {
        throw new BadRequestException(
          'Student is already enrolled in this course',
        );
      }

      // Create enrollment
      const enrollment = manager.create(Enrollment, {
        studentId,
        courseId,
        status: EnrollmentStatus.ACTIVE,
        progress: 0,
        paymentMethod: freeAccess ? 'free' : 'admin_granted',
        paidAmount: freeAccess ? 0 : course.price,
      });

      const saved = await manager.save(Enrollment, enrollment);

      // Update course student count
      const count = await manager.count(Enrollment, {
        where: {
          courseId,
          deletedAt: IsNull(),
          status: EnrollmentStatus.ACTIVE,
        },
      });

      await manager.update(Course, { id: courseId }, { studentCount: count });

      // Log audit
      await manager.save(AdminAuditLog, {
        adminId,
        action: AuditAction.STUDENT_ENROLLED,
        targetUserId: studentId,
        targetEntityId: saved.id,
        description: `Student enrolled in course: ${course.title}. Free access: ${freeAccess}`,
        metadata: { courseId, courseTitle: course.title, freeAccess },
      });

      return saved;
    });
  }

  /**
   * Revoke student enrollment
   */
  async revokeEnrollment(
    enrollmentId: string,
    adminId: string,
    reason?: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const enrollment = await manager.findOne(Enrollment, {
        where: { id: enrollmentId, deletedAt: IsNull() },
        relations: ['course', 'student'],
      });

      if (!enrollment) {
        throw new NotFoundException(
          `Enrollment with ID ${enrollmentId} not found`,
        );
      }

      // If the enrollment was paid, refund the paid amount back to the student's wallet
      if (enrollment.paidAmount && Number(enrollment.paidAmount) > 0) {
        const course = enrollment.course;
        const paidAmount = Number(enrollment.paidAmount);

        // Detect refund currency based on course pricing and paidAmount
        let currency: 'MMK' | 'Baht' | 'USDT' = 'USDT';
        if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
          currency = 'MMK';
        } else if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
          currency = 'Baht';
        } else if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
          currency = 'USDT';
        } else {
          const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
          if (course.priceMMK) candidates.push('MMK');
          if (course.priceBaht) candidates.push('Baht');
          if (course.priceUSDT) candidates.push('USDT');
          if (candidates.length === 1) {
            currency = candidates[0];
          }
        }

        // Use wallet service to credit refund (runs its own safe transaction)
        await this.walletService.credit(
          enrollment.studentId,
          paidAmount,
          WalletTransactionSource.REFUND,
          currency,
          enrollment.id,
          `Enrollment revoked refund for course: ${course.title}`,
          adminId,
        );
      }

      // Soft delete enrollment
      await manager.softRemove(Enrollment, enrollment);

      // Update course student count
      const count = await manager.count(Enrollment, {
        where: {
          courseId: enrollment.courseId,
          deletedAt: IsNull(),
          status: EnrollmentStatus.ACTIVE,
        },
      });

      await manager.update(Course, { id: enrollment.courseId }, {
        studentCount: count,
      });

      // Log audit
      await manager.save(AdminAuditLog, {
        adminId,
        action: AuditAction.ENROLLMENT_REVOKED,
        targetUserId: enrollment.studentId,
        targetEntityId: enrollmentId,
        description: `Enrollment revoked for course: ${enrollment.course.title}. Reason: ${reason || 'N/A'}`,
        metadata: {
          enrollmentId,
          courseId: enrollment.courseId,
          courseTitle: enrollment.course.title,
          reason,
        },
      });

      return { success: true };
    });
  }

  /**
   * Force logout student (invalidate all sessions)
   */
  async forceLogout(studentId: string, adminId: string) {
    return this.dataSource.transaction(async (manager) => {
      const student = await manager.findOne(User, {
        where: { id: studentId, role: UserRole.STUDENT, deletedAt: IsNull() },
      });

      if (!student) {
        throw new NotFoundException(`Student with ID ${studentId} not found`);
      }

      await manager.update(
        UserSession,
        { userId: studentId, isActive: true },
        { isActive: false },
      );

      // Log audit
      await manager.save(AdminAuditLog, {
        adminId,
        action: AuditAction.FORCE_LOGOUT,
        targetUserId: studentId,
        description: 'All active sessions invalidated (force logout)',
        metadata: {},
      });

      return { success: true };
    });
  }

  /**
   * Reset student password
   */
  async resetPassword(
    studentId: string,
    adminId: string,
    newPassword: string,
  ) {
    const bcrypt = await import('bcrypt');
    return this.dataSource.transaction(async (manager) => {
      const student = await manager.findOne(User, {
        where: { id: studentId, role: UserRole.STUDENT, deletedAt: IsNull() },
      });

      if (!student) {
        throw new NotFoundException(`Student with ID ${studentId} not found`);
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      student.passwordHash = passwordHash;
      await manager.save(User, student);

      // Invalidate all sessions
      await manager.update(
        UserSession,
        { userId: studentId, isActive: true },
        { isActive: false },
      );

      // Log audit
      await manager.save(AdminAuditLog, {
        adminId,
        action: AuditAction.PASSWORD_RESET,
        targetUserId: studentId,
        description: 'Password reset by admin',
        metadata: {},
      });

      return { success: true };
    });
  }
}
