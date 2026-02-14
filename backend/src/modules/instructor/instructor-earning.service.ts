import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager, IsNull } from 'typeorm';
import { InstructorEarning, EarningStatus } from './instructor-earning.entity';
import { Enrollment } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';
import { ConfigService } from '@nestjs/config';
import { AdminAuditLog, AuditAction } from '../admin/admin-audit-log.entity';
import { InstructorCommission } from './instructor-commission.entity';

@Injectable()
export class InstructorEarningService {
  private readonly platformCommissionPercent: number;

  constructor(
    @InjectRepository(InstructorEarning)
    private readonly earnings: Repository<InstructorEarning>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(InstructorCommission)
    private readonly commissions: Repository<InstructorCommission>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {
    // Platform commission percentage (default 30%)
    this.platformCommissionPercent = Number(
      this.config.get<string>('app.platformCommissionPercent', '30'),
    );
  }

  async createEarning(
    enrollmentId: string,
    courseId: string,
    instructorId: string,
    manager?: EntityManager,
  ): Promise<InstructorEarning> {
    const executeCreate = async (em: EntityManager) => {
      // Load enrollment with course relation so we can derive paid amount safely
      const enrollment = await em.findOne(Enrollment, {
        where: { id: enrollmentId },
        relations: ['course'],
      });

      if (!enrollment) {
        throw new NotFoundException(`Enrollment ${enrollmentId} not found`);
      }

      // Prefer the actual amount paid on the enrollment (wallet or other payment)
      // Fallbacks use course price fields for backwards compatibility.
      const course =
        enrollment.course ||
        (await em.findOne(Course, { where: { id: courseId } }));

      if (!course) {
        throw new NotFoundException(`Course ${courseId} not found`);
      }

      const rawPrice =
        enrollment.paidAmount ??
        course.price ??
        course.priceMMK ??
        course.priceBaht ??
        course.priceUSDT;

      const coursePrice = Number(rawPrice || 0);

      if (!coursePrice || coursePrice <= 0) {
        throw new BadRequestException(
          `Course ${courseId} has no valid price or paid amount for earning calculation`,
        );
      }
      const platformCommissionAmount =
        (coursePrice * this.platformCommissionPercent) / 100;
      const instructorEarning = coursePrice - platformCommissionAmount;

      const earning = em.create(InstructorEarning, {
        instructorId,
        courseId,
        enrollmentId,
        coursePrice,
        platformCommissionPercent: this.platformCommissionPercent,
        platformCommissionAmount,
        instructorEarning,
        status: EarningStatus.PENDING,
      });

      return em.save(InstructorEarning, earning);
    };

    if (manager) {
      return executeCreate(manager);
    } else {
      return this.dataSource.transaction(executeCreate);
    }
  }

  async getInstructorEarnings(
    instructorId: string,
  ): Promise<InstructorEarning[]> {
    return this.earnings.find({
      where: { instructorId },
      relations: ['course', 'enrollment'],
      order: { createdAt: 'DESC' },
    });
  }

  async getInstructorStats(instructorId: string): Promise<{
    totalEarnings: number;
    pendingEarnings: number;
    paidEarnings: number;
    availableBalance: number;
    currentMonthEarnings: number;
    totalSales: number;
    // Per-currency breakdowns (MMK, Baht, USDT)
    totalEarningsByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
    pendingEarningsByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
    paidEarningsByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
    availableBalanceByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
    currentMonthEarningsByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
  }> {
    const allEarnings = await this.earnings.find({
      where: { instructorId },
      relations: ['course', 'enrollment'],
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const baseTotals = {
      MMK: 0,
      Baht: 0,
      USDT: 0,
    } as Record<'MMK' | 'Baht' | 'USDT', number>;

    const totalEarningsByCurrency = { ...baseTotals };
    const pendingEarningsByCurrency = { ...baseTotals };
    const paidEarningsByCurrency = { ...baseTotals };
    const availableBalanceByCurrency = { ...baseTotals };
    const currentMonthEarningsByCurrency = { ...baseTotals };

    const detectCurrency = (e: InstructorEarning): 'MMK' | 'Baht' | 'USDT' => {
      const course = (e as any).course as Course | undefined;
      const enrollment = (e as any).enrollment as Enrollment | undefined;

      const paidAmount = enrollment?.paidAmount
        ? Number(enrollment.paidAmount)
        : undefined;

      if (course && paidAmount !== undefined) {
        if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
          return 'MMK';
        }
        if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
          return 'Baht';
        }
        if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
          return 'USDT';
        }
      }

      // Fallback: infer from course price fields if only one is set
      if (course) {
        const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
        if (course.priceMMK) candidates.push('MMK');
        if (course.priceBaht) candidates.push('Baht');
        if (course.priceUSDT) candidates.push('USDT');
        if (candidates.length === 1) {
          return candidates[0];
        }
      }

      // Default to USDT when we cannot infer
      return 'USDT';
    };

    let totalEarnings = 0;
    let pendingEarnings = 0;
    let paidEarnings = 0;
    let availableBalance = 0;
    let currentMonthEarnings = 0;

    for (const e of allEarnings) {
      const amount = Number(e.instructorEarning);
      const cur = detectCurrency(e);

      totalEarnings += amount;
      totalEarningsByCurrency[cur] += amount;

      if (e.status === EarningStatus.PENDING) {
        pendingEarnings += amount;
        pendingEarningsByCurrency[cur] += amount;

        if (
          (!e.availableAt || e.availableAt <= now) &&
          !e.payoutId
        ) {
          availableBalance += amount;
          availableBalanceByCurrency[cur] += amount;
        }
      }

      if (e.status === EarningStatus.PAID) {
        paidEarnings += amount;
        paidEarningsByCurrency[cur] += amount;
      }

      if (e.createdAt >= startOfMonth) {
        currentMonthEarnings += amount;
        currentMonthEarningsByCurrency[cur] += amount;
      }
    }

    return {
      totalEarnings,
      pendingEarnings,
      paidEarnings,
      availableBalance,
      currentMonthEarnings,
      totalSales: allEarnings.length,
      totalEarningsByCurrency,
      pendingEarningsByCurrency,
      paidEarningsByCurrency,
      availableBalanceByCurrency,
      currentMonthEarningsByCurrency,
    };
  }

  /**
   * Get effective commission for an instructor (override or default)
   */
  async getCommission(instructorId: string): Promise<{
    commissionRate: number | null;
    defaultCommissionRate: number;
  }> {
    const override = await this.commissions.findOne({
      where: { instructorId },
    });

    return {
      commissionRate: override ? Number(override.commissionRate) : null,
      defaultCommissionRate: this.platformCommissionPercent,
    };
  }

  /**
   * Get earnings by course (for breakdown)
   */
  async getEarningsByCourse(instructorId: string): Promise<
    Array<{
      courseId: string;
      courseTitle: string;
      enrollments: number;
      grossRevenue: number;
      netEarnings: number;
      grossRevenueByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
      netEarningsByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
    }>
  > {
    const earnings = await this.earnings.find({
      where: { instructorId },
      relations: ['course', 'enrollment'],
    });

    const detectCurrency = (e: InstructorEarning): 'MMK' | 'Baht' | 'USDT' => {
      const course = (e as any).course as Course | undefined;
      const enrollment = (e as any).enrollment as Enrollment | undefined;

      const paidAmount = enrollment?.paidAmount
        ? Number(enrollment.paidAmount)
        : undefined;

      if (course && paidAmount !== undefined) {
        if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
          return 'MMK';
        }
        if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
          return 'Baht';
        }
        if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
          return 'USDT';
        }
      }

      if (course) {
        const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
        if (course.priceMMK) candidates.push('MMK');
        if (course.priceBaht) candidates.push('Baht');
        if (course.priceUSDT) candidates.push('USDT');
        if (candidates.length === 1) {
          return candidates[0];
        }
      }

      return 'USDT';
    };

    const courseMap = new Map<
      string,
      {
        courseId: string;
        courseTitle: string;
        enrollments: number;
        grossRevenue: number;
        netEarnings: number;
        grossRevenueByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
        netEarningsByCurrency: Record<'MMK' | 'Baht' | 'USDT', number>;
      }
    >();

    for (const earning of earnings) {
      const courseId = earning.courseId;
      const existing = courseMap.get(courseId);
      const currency = detectCurrency(earning);
      const grossAmount = Number(earning.coursePrice);
      const netAmount = Number(earning.instructorEarning);

      if (existing) {
        existing.enrollments += 1;
        existing.grossRevenue += grossAmount;
        existing.netEarnings += netAmount;
        existing.grossRevenueByCurrency[currency] += grossAmount;
        existing.netEarningsByCurrency[currency] += netAmount;
      } else {
        const baseTotals = { MMK: 0, Baht: 0, USDT: 0 };
        courseMap.set(courseId, {
          courseId,
          courseTitle: earning.course?.title || 'Unknown Course',
          enrollments: 1,
          grossRevenue: grossAmount,
          netEarnings: netAmount,
          grossRevenueByCurrency: { ...baseTotals, [currency]: grossAmount },
          netEarningsByCurrency: { ...baseTotals, [currency]: netAmount },
        });
      }
    }

    return Array.from(courseMap.values()).sort(
      (a, b) => b.netEarnings - a.netEarnings,
    );
  }

  /**
   * Adjust instructor earnings (Admin only)
   */
  async adjustEarning(
    earningId: string,
    adminId: string,
    adjustmentAmount: number,
    reason: string,
  ): Promise<InstructorEarning> {
    return this.dataSource.transaction(async (manager) => {
      const earning = await manager.findOne(InstructorEarning, {
        where: { id: earningId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!earning) {
        throw new Error(`Earning ${earningId} not found`);
      }

      if (earning.status === EarningStatus.PAID) {
        throw new Error('Cannot adjust paid earnings');
      }

      const currentEarning = Number(earning.instructorEarning);
      const newEarning = currentEarning + adjustmentAmount;

      if (newEarning < 0) {
        throw new Error('Adjusted earning cannot be negative');
      }

      earning.instructorEarning = newEarning;
      earning.status = EarningStatus.ADJUSTED;
      earning.adjustedBy = adminId;
      earning.adjustmentReason = reason;

      const saved = await manager.save(InstructorEarning, earning);

      // Log audit
      await manager.save(AdminAuditLog, {
        adminId,
        action: AuditAction.INSTRUCTOR_EARNING_ADJUSTED,
        targetUserId: earning.instructorId,
        description: `Earning adjusted: ${adjustmentAmount >= 0 ? '+' : ''}$${adjustmentAmount.toFixed(2)}. Reason: ${reason}`,
        metadata: {
          earningId: saved.id,
          courseId: earning.courseId,
          adjustmentAmount,
          oldAmount: currentEarning,
          newAmount: newEarning,
          reason,
        },
      });

      return saved;
    });
  }
}
