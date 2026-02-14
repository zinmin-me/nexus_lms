import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In } from 'typeorm';
import { User, UserRole } from './modules/user/user.entity';
import { Course, CourseStatus } from './modules/course/course.entity';
import { Category } from './modules/category/category.entity';
import { Enrollment, EnrollmentStatus } from './modules/enrollment/enrollment.entity';

@Injectable()
export class AppService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
  ) { }

  async getDashboardStats() {
    const [totalUsers, totalCourses, totalCategories, totalEnrollments] =
      await Promise.all([
        this.users.count({ where: { deletedAt: IsNull() } }),
        this.courses.count({ where: { deletedAt: IsNull() } }),
        this.categories.count({ where: { deletedAt: IsNull() } }),
        this.enrollments.count({ where: { deletedAt: IsNull() } }),
      ]);

    return {
      totalUsers,
      totalCourses,
      totalCategories,
      totalEnrollments,
    };
  }

  async getRecentCourses(limit = 5) {
    return this.courses.find({
      where: { deletedAt: IsNull() },
      relations: ['instructor', 'category'],
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async getRecentUsers(limit = 5) {
    return this.users.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async getAnalyticsOverview() {
    const [
      totalUsers,
      activeUsers,
      instructors,
      students,
      totalCourses,
      publishedCourses,
      totalEnrollments,
      completedEnrollments,
      cancelledEnrollments,
    ] = await Promise.all([
      this.users.count({ where: { deletedAt: IsNull() } }),
      this.users.count({ where: { deletedAt: IsNull(), isActive: true } }),
      this.users.count({
        where: { deletedAt: IsNull(), role: UserRole.INSTRUCTOR },
      }),
      this.users.count({
        where: { deletedAt: IsNull(), role: UserRole.STUDENT },
      }),
      this.courses.count({ where: { deletedAt: IsNull() } }),
      this.courses.count({
        where: { deletedAt: IsNull(), status: CourseStatus.PUBLISHED },
      }),
      this.enrollments.count({ where: { deletedAt: IsNull() } }),
      this.enrollments.count({
        where: { deletedAt: IsNull(), status: EnrollmentStatus.COMPLETED },
      }),
      this.enrollments.count({
        where: { deletedAt: IsNull(), status: EnrollmentStatus.CANCELLED },
      }),
    ]);

    // Estimate revenue: load enrollments with course relations to detect currency
    const revenueEnrollments = await this.enrollments.find({
      where: {
        deletedAt: IsNull(),
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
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

    let totalRevenue = 0;
    const totalRevenueByCurrency = { MMK: 0, Baht: 0, USDT: 0 };

    for (const enrollment of revenueEnrollments) {
      if (enrollment.course && enrollment.course.deletedAt === null) {
        const amount = getRevenueAmount(enrollment);
        if (amount > 0) {
          totalRevenue += amount;
          const cur = detectCurrency(enrollment);
          totalRevenueByCurrency[cur] += amount;
        }
      }
    }

    return {
      totalUsers,
      activeUsers,
      instructors,
      students,
      totalCourses,
      publishedCourses,
      totalEnrollments,
      completedEnrollments,
      cancelledEnrollments,
      totalRevenue,
      totalRevenueByCurrency,
    };
  }

  async getTopCourses(limit = 5) {
    // Load enrollments with course relations to calculate revenue by currency
    const allEnrollments = await this.enrollments.find({
      where: { deletedAt: IsNull() },
      relations: ['course'],
    });

    const courseMap = new Map<
      string,
      {
        id: string;
        title: string;
        enrollmentsCount: number;
        revenue: number;
        revenueByCurrency: { MMK: number; Baht: number; USDT: number };
      }
    >();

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

    for (const enrollment of allEnrollments) {
      if (!enrollment.course || enrollment.course.deletedAt !== null) continue;

      const courseId = enrollment.courseId;
      const existing = courseMap.get(courseId);

      const amount = getRevenueAmount(enrollment);
      if (amount <= 0) continue;

      const cur = detectCurrency(enrollment);

      if (existing) {
        existing.enrollmentsCount += 1;
        existing.revenue += amount;
        existing.revenueByCurrency[cur] += amount;
      } else {
        courseMap.set(courseId, {
          id: courseId,
          title: enrollment.course.title,
          enrollmentsCount: 1,
          revenue: amount,
          revenueByCurrency: { MMK: 0, Baht: 0, USDT: 0, [cur]: amount },
        });
      }
    }

    return Array.from(courseMap.values())
      .sort((a, b) => b.enrollmentsCount - a.enrollmentsCount)
      .slice(0, limit)
      .map((c) => ({
        id: c.id,
        title: c.title,
        enrollmentsCount: c.enrollmentsCount,
        revenue: c.revenue,
        revenueByCurrency: c.revenueByCurrency,
      }));
  }

  getHello(): string {
    return 'Hello World!';
  }
}
