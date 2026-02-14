import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThanOrEqual, Between, In } from 'typeorm';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { Course, CourseStatus } from '../course/course.entity';
import { User, UserRole } from '../user/user.entity';
import { InstructorEarning, EarningStatus } from '../instructor/instructor-earning.entity';
import { LessonProgress, ProgressStatus } from '../student/lesson-progress.entity';
import { Category } from '../category/category.entity';
import { ManualPayment, ManualPaymentStatus } from '../payment/manual-payment.entity';

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface AdminDashboardMetrics {
  enrollments: {
    today: number;
    thisWeek: number;
    thisMonth: number;
  };
  revenue: {
    today: number;
    thisMonth: number;
    todayByCurrency: CurrencyTotals;
    thisMonthByCurrency: CurrencyTotals;
    totalByCurrency: CurrencyTotals;
  };
  enrollmentTrend: Array<{
    date: string;
    enrollments: number;
    revenue: number;
  }>;
  courseCompletionRate: number;
  totalRevenue: number;
  platformEarnings: {
    today: number;
    thisMonth: number;
    total: number;
    todayByCurrency: CurrencyTotals;
    thisMonthByCurrency: CurrencyTotals;
    totalByCurrency: CurrencyTotals;
  };
}

export interface AdminActivityItem {
  id: string;
  type: 'enrollment' | 'course_created' | 'user_registered' | 'payment_approved' | 'payout_processed';
  userName?: string;
  courseName?: string;
  amount?: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface PlatformInsight {
  topPerformingCourse: {
    courseId: string;
    courseName: string;
    enrollmentCount: number;
    revenue: number;
  } | null;
  mostActiveInstructor: {
    instructorId: string;
    instructorName: string;
    courseCount: number;
    totalEarnings: number;
  } | null;
  averageCourseCompletionRate: number;
  growthTrend: 'up' | 'down' | 'stable';
}

export interface AdminDashboardData {
  metrics: AdminDashboardMetrics;
  recentActivity: AdminActivityItem[];
  platformInsights: PlatformInsight;
  summary: {
    totalUsers: number;
    totalCourses: number;
    totalEnrollments: number;
    totalCategories: number;
    activeInstructors: number;
    activeStudents: number;
  };
}

@Injectable()
export class AdminDashboardService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(InstructorEarning)
    private readonly earnings: Repository<InstructorEarning>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(ManualPayment)
    private readonly manualPayments: Repository<ManualPayment>,
  ) {}

  async getDashboardData(
    dateRange?: { start: Date; end: Date },
  ): Promise<AdminDashboardData> {
    try {
      const now = new Date();
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - 7);
      const monthStart = new Date(now);
      monthStart.setMonth(monthStart.getMonth() - 1);

      // Fetch all data in parallel
      const [metrics, recentActivity, platformInsights, summary] = await Promise.all([
        this.getMetrics(todayStart, weekStart, monthStart),
        this.getRecentActivity(),
        this.getPlatformInsights(),
        this.getSummary(),
      ]);

      return {
        metrics,
        recentActivity,
        platformInsights,
        summary,
      };
    } catch (error) {
      console.error('Admin dashboard error:', error);
      throw error;
    }
  }

  private async getMetrics(
    todayStart: Date,
    weekStart: Date,
    monthStart: Date,
  ): Promise<AdminDashboardMetrics> {
    // Enrollments
    const enrollmentsToday = await this.enrollments.count({
      where: {
        createdAt: MoreThanOrEqual(todayStart),
        deletedAt: IsNull(),
      },
    });

    const enrollmentsThisWeek = await this.enrollments.count({
      where: {
        createdAt: MoreThanOrEqual(weekStart),
        deletedAt: IsNull(),
      },
    });

    const enrollmentsThisMonth = await this.enrollments.count({
      where: {
        createdAt: MoreThanOrEqual(monthStart),
        deletedAt: IsNull(),
      },
    });

    // Revenue from enrollments - load with relations to detect currency
    const enrollmentsTodayList = await this.enrollments.find({
      where: {
        createdAt: MoreThanOrEqual(todayStart),
        deletedAt: IsNull(),
      },
      relations: ['course'],
    });

    const enrollmentsThisMonthList = await this.enrollments.find({
      where: {
        createdAt: MoreThanOrEqual(monthStart),
        deletedAt: IsNull(),
      },
      relations: ['course'],
    });

    const allEnrollments = await this.enrollments.find({
      where: {
        deletedAt: IsNull(),
      },
      relations: ['course'],
    });

    const detectCurrency = (enrollment: Enrollment): 'MMK' | 'Baht' | 'USDT' => {
      const course = enrollment.course;
      const paidAmount = enrollment.paidAmount ? Number(enrollment.paidAmount) : undefined;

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

    const getRevenueAmount = (enrollment: Enrollment): number => {
      return enrollment.paidAmount 
        ? Number(enrollment.paidAmount)
        : (enrollment.course?.price 
          ? Number(enrollment.course.price)
          : (enrollment.course?.priceMMK 
            ? Number(enrollment.course.priceMMK)
            : (enrollment.course?.priceBaht
              ? Number(enrollment.course.priceBaht)
              : (enrollment.course?.priceUSDT
                ? Number(enrollment.course.priceUSDT)
                : 0))));
    };

    let todayTotal = 0;
    const todayByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of enrollmentsTodayList) {
      const amount = getRevenueAmount(e);
      if (amount > 0) {
        todayTotal += amount;
        const cur = detectCurrency(e);
        todayByCurrency[cur] += amount;
      }
    }

    let monthTotal = 0;
    const thisMonthByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of enrollmentsThisMonthList) {
      const amount = getRevenueAmount(e);
      if (amount > 0) {
        monthTotal += amount;
        const cur = detectCurrency(e);
        thisMonthByCurrency[cur] += amount;
      }
    }

    let totalRevenueAmount = 0;
    const totalByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of allEnrollments) {
      const amount = getRevenueAmount(e);
      if (amount > 0) {
        totalRevenueAmount += amount;
        const cur = detectCurrency(e);
        totalByCurrency[cur] += amount;
      }
    }

    // Platform earnings (commission from instructor earnings) - load with relations to detect currency
    const earningsTodayList = await this.earnings.find({
      where: {
        createdAt: MoreThanOrEqual(todayStart),
      },
      relations: ['course', 'enrollment'],
    });

    const earningsThisMonthList = await this.earnings.find({
      where: {
        createdAt: MoreThanOrEqual(monthStart),
      },
      relations: ['course', 'enrollment'],
    });

    const allEarnings = await this.earnings.find({
      relations: ['course', 'enrollment'],
    });

    const detectEarningCurrency = (e: InstructorEarning): 'MMK' | 'Baht' | 'USDT' => {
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

    let platformEarningsTodayTotal = 0;
    const platformEarningsTodayByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of earningsTodayList) {
      const amount = Number(e.platformCommissionAmount);
      platformEarningsTodayTotal += amount;
      const cur = detectEarningCurrency(e);
      platformEarningsTodayByCurrency[cur] += amount;
    }

    let platformEarningsThisMonthTotal = 0;
    const platformEarningsThisMonthByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of earningsThisMonthList) {
      const amount = Number(e.platformCommissionAmount);
      platformEarningsThisMonthTotal += amount;
      const cur = detectEarningCurrency(e);
      platformEarningsThisMonthByCurrency[cur] += amount;
    }

    let platformEarningsTotalAmount = 0;
    const platformEarningsTotalByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of allEarnings) {
      const amount = Number(e.platformCommissionAmount);
      platformEarningsTotalAmount += amount;
      const cur = detectEarningCurrency(e);
      platformEarningsTotalByCurrency[cur] += amount;
    }

    // Enrollment trend (last 30 days)
    const enrollmentTrend = await this.getEnrollmentTrend(30);

    // Course completion rate
    const completionRate = await this.getCompletionRate();

    return {
      enrollments: {
        today: enrollmentsToday,
        thisWeek: enrollmentsThisWeek,
        thisMonth: enrollmentsThisMonth,
      },
      revenue: {
        today: todayTotal,
        thisMonth: monthTotal,
        todayByCurrency,
        thisMonthByCurrency,
        totalByCurrency,
      },
      enrollmentTrend,
      courseCompletionRate: completionRate,
      totalRevenue: totalRevenueAmount,
      platformEarnings: {
        today: platformEarningsTodayTotal,
        thisMonth: platformEarningsThisMonthTotal,
        total: platformEarningsTotalAmount,
        todayByCurrency: platformEarningsTodayByCurrency,
        thisMonthByCurrency: platformEarningsThisMonthByCurrency,
        totalByCurrency: platformEarningsTotalByCurrency,
      },
    };
  }

  private async getEnrollmentTrend(
    days: number,
  ): Promise<Array<{ date: string; enrollments: number; revenue: number }>> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const trend = await this.enrollments
      .createQueryBuilder('enrollment')
      .innerJoin('enrollment.course', 'course')
      .where('enrollment.createdAt >= :startDate', { startDate })
      .andWhere('enrollment.deletedAt IS NULL')
      .select('DATE(enrollment.createdAt)', 'date')
      .addSelect('COUNT(*)', 'enrollments')
      .addSelect('COALESCE(SUM(CAST(course.price AS DECIMAL)), 0)', 'revenue')
      .groupBy('DATE(enrollment.createdAt)')
      .orderBy('DATE(enrollment.createdAt)', 'ASC')
      .getRawMany();

    return trend.map((t) => {
      let dateStr: string;
      if (t.date instanceof Date) {
        dateStr = t.date.toISOString().split('T')[0];
      } else if (typeof t.date === 'string') {
        dateStr = t.date.split('T')[0];
      } else {
        dateStr = new Date().toISOString().split('T')[0];
      }
      return {
        date: dateStr,
        enrollments: parseInt(t.enrollments, 10),
        revenue: parseFloat(t.revenue || '0'),
      };
    });
  }

  private async getCompletionRate(): Promise<number> {
    const totalEnrollments = await this.enrollments.count({
      where: {
        deletedAt: IsNull(),
      },
    });

    if (totalEnrollments === 0) return 0;

    const completedEnrollments = await this.enrollments.count({
      where: {
        status: EnrollmentStatus.COMPLETED,
        deletedAt: IsNull(),
      },
    });

    return (completedEnrollments / totalEnrollments) * 100;
  }

  private async getRecentActivity(): Promise<AdminActivityItem[]> {
    const activities: AdminActivityItem[] = [];

    // Recent enrollments
    const recentEnrollments = await this.enrollments.find({
      where: {
        deletedAt: IsNull(),
      },
      relations: ['student', 'course'],
      order: { createdAt: 'DESC' },
      take: 10,
    });

    recentEnrollments.forEach((enrollment) => {
      if (enrollment.student && enrollment.course) {
        activities.push({
          id: enrollment.id,
          type: 'enrollment',
          userName: enrollment.student.fullName || enrollment.student.email,
          courseName: enrollment.course.title,
          amount: enrollment.course.price ? Number(enrollment.course.price) : undefined,
          timestamp: enrollment.createdAt,
        });
      }
    });

    // Recent course creations
    const recentCourses = await this.courses.find({
      where: {
        deletedAt: IsNull(),
      },
      relations: ['instructor'],
      order: { createdAt: 'DESC' },
      take: 5,
    });

    recentCourses.forEach((course) => {
      if (course.instructor) {
        activities.push({
          id: course.id,
          type: 'course_created',
          userName: course.instructor.fullName || course.instructor.email,
          courseName: course.title,
          timestamp: course.createdAt,
        });
      }
    });

    // Recent user registrations
    const recentUsers = await this.users.find({
      where: {
        role: In([UserRole.STUDENT, UserRole.INSTRUCTOR]),
      },
      order: { createdAt: 'DESC' },
      take: 5,
    });

    recentUsers.forEach((user) => {
      activities.push({
        id: user.id,
        type: 'user_registered',
        userName: user.fullName || user.email,
        timestamp: user.createdAt,
        metadata: {
          role: user.role,
        },
      });
    });

    // Recent payment approvals
    const recentPayments = await this.manualPayments.find({
      where: {
        status: ManualPaymentStatus.APPROVED,
      },
      relations: ['student'],
      order: { reviewedAt: 'DESC' },
      take: 5,
    });

    recentPayments.forEach((payment) => {
      if (payment.student) {
        activities.push({
          id: payment.id,
          type: 'payment_approved',
          userName: payment.student.fullName || payment.student.email,
          amount: Number(payment.amount),
          timestamp: payment.reviewedAt || payment.createdAt,
        });
      }
    });

    // Sort by timestamp and return top 15
    return activities
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 15);
  }

  private async getPlatformInsights(): Promise<PlatformInsight> {
    // Top performing course (most enrollments)
    const topCourse = await this.enrollments
      .createQueryBuilder('enrollment')
      .innerJoin('enrollment.course', 'course')
      .where('enrollment.deletedAt IS NULL')
      .andWhere('course.deletedAt IS NULL')
      .select('course.id', 'courseId')
      .addSelect('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(CAST(course.price AS DECIMAL)), 0)', 'revenue')
      .groupBy('course.id')
      .orderBy('count', 'DESC')
      .limit(1)
      .getRawOne();

    let topPerformingCourse = null;
    if (topCourse) {
      const course = await this.courses.findOne({
        where: { id: topCourse.courseId },
        select: ['id', 'title'],
      });
      if (course) {
        topPerformingCourse = {
          courseId: course.id,
          courseName: course.title,
          enrollmentCount: parseInt(topCourse.count, 10),
          revenue: parseFloat(topCourse.revenue || '0'),
        };
      }
    }

    // Most active instructor
    const topInstructor = await this.courses
      .createQueryBuilder('course')
      .where('course.deletedAt IS NULL')
      .andWhere('course.instructorId IS NOT NULL')
      .select('course.instructorId', 'instructorId')
      .addSelect('COUNT(*)', 'courseCount')
      .addSelect('SUM(course.studentCount)', 'totalStudents')
      .groupBy('course.instructorId')
      .orderBy('COUNT(*)', 'DESC')
      .addOrderBy('SUM(course.studentCount)', 'DESC')
      .limit(1)
      .getRawOne();

    let mostActiveInstructor = null;
    if (topInstructor) {
      const instructor = await this.users.findOne({
        where: { id: topInstructor.instructorId },
        select: ['id', 'fullName', 'email'],
      });

      const instructorEarnings = await this.earnings
        .createQueryBuilder('earning')
        .where('earning.instructorId = :instructorId', {
          instructorId: topInstructor.instructorId,
        })
        .select('SUM(earning.instructorEarning)', 'total')
        .getRawOne();

      if (instructor) {
        mostActiveInstructor = {
          instructorId: instructor.id,
          instructorName: instructor.fullName || instructor.email,
          courseCount: parseInt(topInstructor.courseCount, 10),
          totalEarnings: parseFloat(instructorEarnings?.total || '0'),
        };
      }
    }

    // Average course completion rate
    const avgCompletionRate = await this.getCompletionRate();

    // Growth trend (compare last 7 days vs previous 7 days)
    const now = new Date();
    const last7Days = new Date(now);
    last7Days.setDate(last7Days.getDate() - 7);
    const previous7Days = new Date(now);
    previous7Days.setDate(previous7Days.getDate() - 14);

    const enrollmentsLast7Days = await this.enrollments.count({
      where: {
        createdAt: Between(previous7Days, last7Days),
        deletedAt: IsNull(),
      },
    });

    const previous7DaysStart = new Date(previous7Days.getTime() - 7 * 24 * 60 * 60 * 1000);
    const enrollmentsPrevious7Days = await this.enrollments.count({
      where: {
        createdAt: Between(previous7DaysStart, previous7Days),
        deletedAt: IsNull(),
      },
    });

    let growthTrend: 'up' | 'down' | 'stable' = 'stable';
    if (enrollmentsLast7Days > enrollmentsPrevious7Days * 1.1) {
      growthTrend = 'up';
    } else if (enrollmentsLast7Days < enrollmentsPrevious7Days * 0.9) {
      growthTrend = 'down';
    }

    return {
      topPerformingCourse,
      mostActiveInstructor,
      averageCourseCompletionRate: avgCompletionRate,
      growthTrend,
    };
  }

  private async getSummary(): Promise<{
    totalUsers: number;
    totalCourses: number;
    totalEnrollments: number;
    totalCategories: number;
    activeInstructors: number;
    activeStudents: number;
  }> {
    const [
      totalUsers,
      totalCourses,
      totalEnrollments,
      totalCategories,
      activeInstructors,
      activeStudents,
    ] = await Promise.all([
      this.users.count({
        where: {
          role: In([UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN]),
        },
      }),
      this.courses.count({
        where: {
          deletedAt: IsNull(),
        },
      }),
      this.enrollments.count({
        where: {
          deletedAt: IsNull(),
        },
      }),
      this.categories.count({
        where: {
          isDeleted: false,
          deletedAt: IsNull(),
        },
      }),
      this.users.count({
        where: {
          role: UserRole.INSTRUCTOR,
        },
      }),
      this.users.count({
        where: {
          role: UserRole.STUDENT,
        },
      }),
    ]);

    return {
      totalUsers,
      totalCourses,
      totalEnrollments,
      totalCategories,
      activeInstructors,
      activeStudents,
    };
  }
}
