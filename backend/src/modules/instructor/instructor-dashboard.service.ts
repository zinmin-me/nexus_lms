import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThanOrEqual, LessThanOrEqual, Between, In } from 'typeorm';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { InstructorEarning, EarningStatus } from './instructor-earning.entity';
import { Course, CourseStatus } from '../course/course.entity';
import { Lesson } from '../lesson/lesson.entity';
import { LessonProgress, ProgressStatus } from '../student/lesson-progress.entity';
import { InstructorPayout, PayoutStatus } from './instructor-payout.entity';
import { Section } from '../section/section.entity';

export interface DashboardMetrics {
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
  };
  courseSalesTrend: Array<{
    date: string;
    sales: number;
    revenue: number;
  }>;
  courseCompletionRate: number;
  averageCourseRating: number;
}

export interface ActivityItem {
  id: string;
  type: 'enrollment' | 'lesson_completion' | 'course_review';
  studentName: string;
  courseName: string;
  courseId: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface TodoItem {
  id: string;
  type: 'unanswered_question' | 'draft_course' | 'draft_lesson' | 'low_completion';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  courseId?: string;
  courseName?: string;
  actionUrl: string;
}

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface EarningsSnapshot {
  today: number;
  thisMonth: number;
  pendingBalance: number;
  availableBalance: number;
  byCurrency: {
    today: CurrencyTotals;
    thisMonth: CurrencyTotals;
    pendingBalance: CurrencyTotals;
    availableBalance: CurrencyTotals;
  };
}

export interface EngagementInsight {
  mostActiveCourse: {
    courseId: string;
    courseName: string;
    enrollmentCount: number;
  } | null;
  highestDropOffCourse: {
    courseId: string;
    courseName: string;
    dropOffRate: number;
  } | null;
  averageLessonCompletionTime: number; // in minutes
  engagementTrend: 'up' | 'down' | 'stable';
}

export interface DashboardData {
  metrics: DashboardMetrics;
  recentActivity: ActivityItem[];
  todos: TodoItem[];
  earningsSnapshot: EarningsSnapshot;
  engagementInsights: EngagementInsight;
  draftCounts: {
    courses: number;
    lessons: number;
  };
  publishedCounts: {
    courses: number;
  };
}

@Injectable()
export class InstructorDashboardService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(InstructorEarning)
    private readonly earnings: Repository<InstructorEarning>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(InstructorPayout)
    private readonly payouts: Repository<InstructorPayout>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
  ) {}

  async getDashboardData(
    instructorId: string,
    dateRange?: { start: Date; end: Date },
  ): Promise<DashboardData> {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);
    const monthStart = new Date(now);
    monthStart.setMonth(monthStart.getMonth() - 1);

    // Get instructor's courses
    const instructorCourses = await this.courses.find({
      where: { instructorId, deletedAt: IsNull() },
      select: ['id', 'title'],
    });
    const courseIds = instructorCourses.map((c) => c.id);

    if (courseIds.length === 0) {
      // Return empty dashboard if no courses
      return this.getEmptyDashboard();
    }

    // Fetch all data in parallel
    const [
      metrics,
      recentActivity,
      todos,
      earningsSnapshot,
      engagementInsights,
      draftCounts,
      publishedCounts,
    ] = await Promise.all([
      this.getMetrics(instructorId, courseIds, todayStart, weekStart, monthStart),
      this.getRecentActivity(instructorId, courseIds),
      this.getTodos(instructorId, instructorCourses),
      this.getEarningsSnapshot(instructorId),
      this.getEngagementInsights(instructorId, courseIds),
      this.getDraftCounts(instructorId, courseIds),
      this.getPublishedCounts(instructorId),
    ]);

    return {
      metrics,
      recentActivity,
      todos,
      earningsSnapshot,
      engagementInsights,
      draftCounts,
      publishedCounts,
    };
  }

  private async getMetrics(
    instructorId: string,
    courseIds: string[],
    todayStart: Date,
    weekStart: Date,
    monthStart: Date,
  ): Promise<DashboardMetrics> {
    // Enrollments
    const enrollmentsToday = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        createdAt: MoreThanOrEqual(todayStart),
        deletedAt: IsNull(),
      },
    });

    const enrollmentsThisWeek = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        createdAt: MoreThanOrEqual(weekStart),
        deletedAt: IsNull(),
      },
    });

    const enrollmentsThisMonth = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        createdAt: MoreThanOrEqual(monthStart),
        deletedAt: IsNull(),
      },
    });

    // Revenue from earnings - load with relations to detect currency
    const earningsTodayList = await this.earnings.find({
      where: {
        instructorId,
        createdAt: MoreThanOrEqual(todayStart),
      },
      relations: ['course', 'enrollment'],
    });

    const earningsThisMonthList = await this.earnings.find({
      where: {
        instructorId,
        createdAt: MoreThanOrEqual(monthStart),
      },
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

    let todayTotal = 0;
    const todayByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of earningsTodayList) {
      const amount = Number(e.instructorEarning);
      todayTotal += amount;
      const cur = detectCurrency(e);
      todayByCurrency[cur] += amount;
    }

    let monthTotal = 0;
    const thisMonthByCurrency: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    for (const e of earningsThisMonthList) {
      const amount = Number(e.instructorEarning);
      monthTotal += amount;
      const cur = detectCurrency(e);
      thisMonthByCurrency[cur] += amount;
    }

    // Course sales trend (last 30 days)
    const salesTrend = await this.getSalesTrend(instructorId, 30);

    // Course completion rate
    const completionRate = await this.getCompletionRate(courseIds);

    // Average course rating (only for courses that have ratings)
    // Check if any courses have ratings first
    const coursesWithRatings = await this.courses.count({
      where: {
        instructorId,
        deletedAt: IsNull(),
        rating: MoreThanOrEqual(0.01), // At least 0.01 to be considered a valid rating
      },
    });

    let avgRating: number | null = null;
    if (coursesWithRatings > 0) {
      const avgRatingResult = await this.courses
        .createQueryBuilder('course')
        .where('course.instructorId = :instructorId', { instructorId })
        .andWhere('course.deletedAt IS NULL')
        .andWhere('course.rating IS NOT NULL')
        .andWhere('course.rating >= :minRating', { minRating: 0.01 })
        .select('AVG(course.rating)', 'avg')
        .getRawOne();
      
      if (avgRatingResult?.avg) {
        avgRating = parseFloat(avgRatingResult.avg);
      }
    }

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
      },
      courseSalesTrend: salesTrend,
      courseCompletionRate: completionRate,
      averageCourseRating: avgRating ?? 0, // Use nullish coalescing - 0 means no ratings
    };
  }

  private async getSalesTrend(
    instructorId: string,
    days: number,
  ): Promise<Array<{ date: string; sales: number; revenue: number }>> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const earnings = await this.earnings
      .createQueryBuilder('earning')
      .where('earning.instructorId = :instructorId', { instructorId })
      .andWhere('earning.createdAt >= :startDate', { startDate })
      .select('DATE(earning.createdAt)', 'date')
      .addSelect('COUNT(*)', 'sales')
      .addSelect('SUM(earning.instructorEarning)', 'revenue')
      .groupBy('DATE(earning.createdAt)')
      .orderBy('DATE(earning.createdAt)', 'ASC')
      .getRawMany();

    return earnings.map((e) => ({
      date: e.date.toISOString().split('T')[0],
      sales: parseInt(e.sales, 10),
      revenue: parseFloat(e.revenue || '0'),
    }));
  }

  private async getCompletionRate(courseIds: string[]): Promise<number> {
    if (courseIds.length === 0) return 0;

    const totalEnrollments = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        deletedAt: IsNull(),
      },
    });

    if (totalEnrollments === 0) return 0;

    const completedEnrollments = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        status: EnrollmentStatus.COMPLETED,
        deletedAt: IsNull(),
      },
    });

    return (completedEnrollments / totalEnrollments) * 100;
  }

  private async getRecentActivity(
    instructorId: string,
    courseIds: string[],
  ): Promise<ActivityItem[]> {
    if (courseIds.length === 0) return [];

    // Get recent enrollments
    const recentEnrollments = await this.enrollments.find({
      where: {
        courseId: In(courseIds),
        deletedAt: IsNull(),
      },
      relations: ['student', 'course'],
      order: { createdAt: 'DESC' },
      take: 10,
    });

    // Get recent lesson completions
    const recentCompletions = await this.lessonProgress
      .createQueryBuilder('progress')
      .innerJoin('progress.lesson', 'lesson')
      .innerJoin('lesson.section', 'section')
      .innerJoin('section.course', 'course')
      .leftJoinAndSelect('progress.student', 'student')
      .leftJoinAndSelect('progress.lesson', 'lessonSelect')
      .leftJoinAndSelect('lessonSelect.section', 'sectionSelect')
      .leftJoinAndSelect('sectionSelect.course', 'courseSelect')
      .where('course.instructorId = :instructorId', { instructorId })
      .andWhere('course.deletedAt IS NULL')
      .andWhere('progress.status = :status', { status: ProgressStatus.COMPLETED })
      .orderBy('progress.completedAt', 'DESC')
      .addOrderBy('progress.updatedAt', 'DESC')
      .take(10)
      .getMany();

    const activities: ActivityItem[] = [];

    // Add enrollments
    recentEnrollments.forEach((enrollment) => {
      activities.push({
        id: enrollment.id,
        type: 'enrollment',
        studentName: enrollment.student.fullName || enrollment.student.email,
        courseName: enrollment.course.title,
        courseId: enrollment.course.id,
        timestamp: enrollment.createdAt,
      });
    });

    // Add lesson completions
    for (const progress of recentCompletions) {
      const lesson = (progress as any).lessonSelect;
      const section = (progress as any).lessonSelect?.sectionSelect;
      const course = section?.courseSelect;
      if (lesson && course) {
        activities.push({
          id: progress.id,
          type: 'lesson_completion',
          studentName: progress.student.fullName || progress.student.email,
          courseName: course.title,
          courseId: course.id,
          timestamp: progress.completedAt || progress.updatedAt,
          metadata: {
            lessonTitle: lesson.title,
          },
        });
      }
    }

    // Sort by timestamp and return top 15
    return activities
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 15);
  }

  private async getTodos(
    instructorId: string,
    courses: Array<{ id: string; title: string }>,
  ): Promise<TodoItem[]> {
    const todos: TodoItem[] = [];

    // Draft courses
    const draftCourses = await this.courses.find({
      where: {
        instructorId,
        status: CourseStatus.DRAFT,
        deletedAt: IsNull(),
      },
      select: ['id', 'title'],
    });

    draftCourses.forEach((course) => {
      todos.push({
        id: `draft-course-${course.id}`,
        type: 'draft_course',
        title: `Complete draft course: ${course.title}`,
        description: 'This course is still in draft status',
        priority: 'medium',
        courseId: course.id,
        courseName: course.title,
        actionUrl: `/instructor/courses/${course.id}/sections`,
      });
    });

    // Draft lessons
    const draftLessons = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoin('lesson.section', 'section')
      .innerJoin('section.course', 'course')
      .leftJoinAndSelect('lesson.section', 'sectionSelect')
      .leftJoinAndSelect('sectionSelect.course', 'courseSelect')
      .where('course.instructorId = :instructorId', { instructorId })
      .andWhere('course.deletedAt IS NULL')
      .andWhere('lesson.isPublished = :isPublished', { isPublished: false })
      .andWhere('lesson.deletedAt IS NULL')
      .take(10)
      .getMany();

    draftLessons.forEach((lesson) => {
      const section = (lesson as any).sectionSelect;
      if (section && section.courseSelect) {
        todos.push({
          id: `draft-lesson-${lesson.id}`,
          type: 'draft_lesson',
          title: `Publish lesson: ${lesson.title}`,
          description: 'This lesson is not yet published',
          priority: 'low',
          courseId: section.courseSelect.id,
          courseName: section.courseSelect.title,
          actionUrl: `/instructor/courses/${section.courseSelect.id}/sections/${section.id}/lessons`,
        });
      }
    });

    // Low completion rate courses
    for (const course of courses) {
      const completionRate = await this.getCompletionRate([course.id]);
      if (completionRate > 0 && completionRate < 30) {
        todos.push({
          id: `low-completion-${course.id}`,
          type: 'low_completion',
          title: `Low completion rate: ${course.title}`,
          description: `Only ${completionRate.toFixed(1)}% of students complete this course`,
          priority: 'high',
          courseId: course.id,
          courseName: course.title,
          actionUrl: `/instructor/courses/${course.id}/sections`,
        });
      }
    }

    return todos.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }

  private async getEarningsSnapshot(instructorId: string): Promise<EarningsSnapshot> {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(now);
    monthStart.setMonth(monthStart.getMonth() - 1);

    // Load all earnings with relations so we can infer currency
    const allEarnings = await this.earnings.find({
      where: { instructorId },
      relations: ['course', 'enrollment'],
    });

    // Get payouts that are pending (REQUESTED or APPROVED status)
    const pendingPayoutIds = await this.payouts
      .createQueryBuilder('payout')
      .where('payout.instructorId = :instructorId', { instructorId })
      .andWhere('payout.status IN (:...statuses)', { statuses: [PayoutStatus.REQUESTED, PayoutStatus.APPROVED] })
      .select('payout.id', 'id')
      .getRawMany();

    const totalsTemplate: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };

    const todayByCurrency: CurrencyTotals = { ...totalsTemplate };
    const thisMonthByCurrency: CurrencyTotals = { ...totalsTemplate };
    const pendingByCurrency: CurrencyTotals = { ...totalsTemplate };
    const availableByCurrency: CurrencyTotals = { ...totalsTemplate };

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

    const pendingPayoutIdSet = new Set(pendingPayoutIds.map((p) => p.id));

    let todayTotal = 0;
    let monthTotal = 0;
    let pendingTotal = 0;
    let availableTotal = 0;

    for (const e of allEarnings) {
      const amount = Number(e.instructorEarning);
      const cur = detectCurrency(e);

      if (e.createdAt >= todayStart) {
        todayTotal += amount;
        todayByCurrency[cur] += amount;
      }

      if (e.createdAt >= monthStart) {
        monthTotal += amount;
        thisMonthByCurrency[cur] += amount;
      }

      if (e.status === EarningStatus.PENDING) {
        pendingTotal += amount;
        pendingByCurrency[cur] += amount;

        const isInPendingPayout =
          e.payoutId && pendingPayoutIdSet.has(e.payoutId);
        if (!isInPendingPayout) {
          availableTotal += amount;
          availableByCurrency[cur] += amount;
        }
      }
    }

    return {
      today: todayTotal,
      thisMonth: monthTotal,
      pendingBalance: pendingTotal,
      availableBalance: availableTotal,
      byCurrency: {
        today: todayByCurrency,
        thisMonth: thisMonthByCurrency,
        pendingBalance: pendingByCurrency,
        availableBalance: availableByCurrency,
      },
    };
  }

  private async getEngagementInsights(
    instructorId: string,
    courseIds: string[],
  ): Promise<EngagementInsight> {
    if (courseIds.length === 0) {
      return {
        mostActiveCourse: null,
        highestDropOffCourse: null,
        averageLessonCompletionTime: 0,
        engagementTrend: 'stable',
      };
    }

    // Most active course (most enrollments)
    const mostActive = await this.enrollments
      .createQueryBuilder('enrollment')
      .where('enrollment.courseId IN (:...courseIds)', { courseIds })
      .andWhere('enrollment.deletedAt IS NULL')
      .select('enrollment.courseId', 'courseId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('enrollment.courseId')
      .orderBy('count', 'DESC')
      .limit(1)
      .getRawOne();

    let mostActiveCourse = null;
    if (mostActive) {
      const course = await this.courses.findOne({
        where: { id: mostActive.courseId },
        select: ['id', 'title'],
      });
      if (course) {
        mostActiveCourse = {
          courseId: course.id,
          courseName: course.title,
          enrollmentCount: parseInt(mostActive.count, 10),
        };
      }
    }

    // Highest drop-off course (lowest completion rate)
    const dropOffRates = await Promise.all(
      courseIds.map(async (courseId) => {
        const rate = await this.getCompletionRate([courseId]);
        return { courseId, rate };
      }),
    );

    const highestDropOff = dropOffRates
      .filter((r) => r.rate > 0)
      .sort((a, b) => a.rate - b.rate)[0];

    let highestDropOffCourse = null;
    if (highestDropOff) {
      const course = await this.courses.findOne({
        where: { id: highestDropOff.courseId },
        select: ['id', 'title'],
      });
      if (course) {
        highestDropOffCourse = {
          courseId: course.id,
          courseName: course.title,
          dropOffRate: highestDropOff.rate,
        };
      }
    }

    // Average lesson completion time (in minutes)
    // Use startedAt if available, otherwise use createdAt as fallback
    // Only calculate for completed lessons
    const avgCompletionTime = await this.lessonProgress
      .createQueryBuilder('progress')
      .innerJoin('progress.lesson', 'lesson')
      .innerJoin('lesson.section', 'section')
      .innerJoin('section.course', 'course')
      .where('course.instructorId = :instructorId', { instructorId })
      .andWhere('course.deletedAt IS NULL')
      .andWhere('progress.completedAt IS NOT NULL')
      .andWhere('progress.status = :status', { status: ProgressStatus.COMPLETED })
      .andWhere('progress.completedAt > COALESCE(progress.startedAt, progress.createdAt)')
      .select(
        `AVG(EXTRACT(EPOCH FROM (progress.completedAt - COALESCE(progress.startedAt, progress.createdAt))) / 60)`,
        'avg',
      )
      .getRawOne();

    // Engagement trend (compare last 7 days vs previous 7 days)
    const now = new Date();
    const last7Days = new Date(now);
    last7Days.setDate(last7Days.getDate() - 7);
    const previous7Days = new Date(now);
    previous7Days.setDate(previous7Days.getDate() - 14);

    const enrollmentsLast7Days = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        createdAt: Between(previous7Days, last7Days),
        deletedAt: IsNull(),
      },
    });

    const previous7DaysStart = new Date(previous7Days.getTime() - 7 * 24 * 60 * 60 * 1000);
    const enrollmentsPrevious7Days = await this.enrollments.count({
      where: {
        courseId: In(courseIds),
        createdAt: Between(previous7DaysStart, previous7Days),
        deletedAt: IsNull(),
      },
    });

    let engagementTrend: 'up' | 'down' | 'stable' = 'stable';
    if (enrollmentsLast7Days > enrollmentsPrevious7Days * 1.1) {
      engagementTrend = 'up';
    } else if (enrollmentsLast7Days < enrollmentsPrevious7Days * 0.9) {
      engagementTrend = 'down';
    }

    return {
      mostActiveCourse,
      highestDropOffCourse,
      averageLessonCompletionTime: avgCompletionTime?.avg ? parseFloat(avgCompletionTime.avg) : 0,
      engagementTrend,
    };
  }

  private async getDraftCounts(
    instructorId: string,
    courseIds: string[],
  ): Promise<{ courses: number; lessons: number }> {
    const draftCourses = await this.courses.count({
      where: {
        instructorId,
        status: CourseStatus.DRAFT,
        deletedAt: IsNull(),
      },
    });

    const draftLessons = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoin('lesson.section', 'section')
      .innerJoin('section.course', 'course')
      .where('course.instructorId = :instructorId', { instructorId })
      .andWhere('course.deletedAt IS NULL')
      .andWhere('lesson.isPublished = :isPublished', { isPublished: false })
      .andWhere('lesson.deletedAt IS NULL')
      .getCount();

    return {
      courses: draftCourses,
      lessons: draftLessons,
    };
  }

  private async getPublishedCounts(
    instructorId: string,
  ): Promise<{ courses: number }> {
    const publishedCourses = await this.courses.count({
      where: {
        instructorId,
        status: CourseStatus.PUBLISHED,
        deletedAt: IsNull(),
      },
    });

    return {
      courses: publishedCourses,
    };
  }

  private getEmptyDashboard(): DashboardData {
    const emptyCurrencyTotals: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
    return {
      metrics: {
        enrollments: { today: 0, thisWeek: 0, thisMonth: 0 },
        revenue: {
          today: 0,
          thisMonth: 0,
          todayByCurrency: emptyCurrencyTotals,
          thisMonthByCurrency: emptyCurrencyTotals,
        },
        courseSalesTrend: [],
        courseCompletionRate: 0,
        averageCourseRating: 0,
      },
      recentActivity: [],
      todos: [],
      earningsSnapshot: {
        today: 0,
        thisMonth: 0,
        pendingBalance: 0,
        availableBalance: 0,
        byCurrency: {
          today: { MMK: 0, Baht: 0, USDT: 0 },
          thisMonth: { MMK: 0, Baht: 0, USDT: 0 },
          pendingBalance: { MMK: 0, Baht: 0, USDT: 0 },
          availableBalance: { MMK: 0, Baht: 0, USDT: 0 },
        },
      },
      engagementInsights: {
        mostActiveCourse: null,
        highestDropOffCourse: null,
        averageLessonCompletionTime: 0,
        engagementTrend: 'stable',
      },
      draftCounts: {
        courses: 0,
        lessons: 0,
      },
      publishedCounts: {
        courses: 0,
      },
    };
  }
}
