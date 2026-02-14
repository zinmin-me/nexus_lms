import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, DataSource, EntityManager } from 'typeorm';
import { Enrollment, EnrollmentStatus } from './enrollment.entity';
import { Course } from '../course/course.entity';
import { User } from '../user/user.entity';
import { WalletService } from '../wallet/wallet.service';
import { WalletTransactionSource } from '../wallet/wallet-transaction.entity';
import { InstructorEarningService } from '../instructor/instructor-earning.service';
import { NotificationEventService } from '../notification/notification-event.service';

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly walletService: WalletService,
    private readonly instructorEarningService: InstructorEarningService,
    private readonly dataSource: DataSource,
    private readonly notificationEvents: NotificationEventService,
  ) { }

  async findAll(filters?: {
    courseId?: string;
    studentId?: string;
    status?: EnrollmentStatus;
  }): Promise<Enrollment[]> {
    const queryBuilder = this.enrollments.createQueryBuilder('enrollment');

    queryBuilder
      .leftJoinAndSelect('enrollment.student', 'student')
      .leftJoinAndSelect('enrollment.course', 'course')
      .leftJoinAndSelect('course.instructor', 'instructor')
      .leftJoinAndSelect('course.category', 'category')
      .where('enrollment.deletedAt IS NULL');

    if (filters?.courseId) {
      queryBuilder.andWhere('enrollment.courseId = :courseId', {
        courseId: filters.courseId,
      });
    }

    if (filters?.studentId) {
      queryBuilder.andWhere('enrollment.studentId = :studentId', {
        studentId: filters.studentId,
      });
    }

    if (filters?.status) {
      queryBuilder.andWhere('enrollment.status = :status', {
        status: filters.status,
      });
    }

    queryBuilder.orderBy('enrollment.createdAt', 'DESC');

    return queryBuilder.getMany();
  }

  async findOne(id: string): Promise<Enrollment> {
    const enrollment = await this.enrollments.findOne({
      where: { id, deletedAt: IsNull() },
      relations: ['student', 'course', 'course.instructor', 'course.category'],
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID ${id} not found`);
    }

    return enrollment;
  }

  async create(
    studentId: string,
    courseId: string,
    status?: EnrollmentStatus,
    useWallet = false,
  ): Promise<Enrollment> {
    // Validate student exists
    const student = await this.users.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    // Validate course exists
    const course = await this.courses.findOne({ where: { id: courseId } });
    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    // Check if enrollment already exists (including soft-deleted to avoid unique constraint violation)
    const existing = await this.enrollments.findOne({
      where: { studentId, courseId },
      withDeleted: true,
    });

    if (existing && !existing.deletedAt) {
      throw new ConflictException(
        'You are already enrolled in this course',
      );
    }

    // If using wallet and course has a price, check balance and deduct (same for new enrollment or re-enrollment after revoke)
    // If course is free, fall through to free enrollment below
    if (useWallet) {
      // Get student's preferred currency (default to USDT)
      const studentUser = await this.users.findOne({ where: { id: studentId } });
      if (!studentUser) {
        throw new NotFoundException(`Student with ID ${studentId} not found`);
      }
      const currency = (studentUser.preferredCurrency || 'USDT') as 'MMK' | 'Baht' | 'USDT';

      // Get course price in student's preferred currency
      const coursePrice = currency === 'MMK' ? course.priceMMK : currency === 'Baht' ? course.priceBaht : course.priceUSDT;
      const priceNum = Number(coursePrice) || 0;

      // Free course: skip wallet flow and fall through to free enrollment
      if (!coursePrice || coursePrice <= 0 || isNaN(priceNum) || priceNum <= 0) {
        // Fall through to free enrollment (no payment) below
      } else {
      const walletBalance = await this.walletService.getBalance(studentId, currency);
      if (walletBalance < priceNum) {
        throw new BadRequestException(
          `Insufficient ${currency} wallet balance. Please top up your wallet first.`,
        );
      }

      const revokedEnrollmentId = existing?.deletedAt ? existing.id : null;

      try {
        return await this.dataSource.transaction(async (manager) => {
          await this.walletService.debit(
            studentId,
            priceNum,
            WalletTransactionSource.COURSE_PURCHASE,
            currency,
            undefined,
            `Course purchase: ${course.title}`,
            manager,
          );

          let saved: Enrollment;

          if (revokedEnrollmentId) {
            // Re-enrollment after revoke: restore the soft-deleted enrollment and update payment
            const toRestore = await manager.findOne(Enrollment, {
              where: { id: revokedEnrollmentId },
              withDeleted: true,
            });
            if (!toRestore) {
              throw new NotFoundException('Enrollment not found');
            }
            (toRestore as any).deletedAt = null;
            toRestore.status = status ?? EnrollmentStatus.ACTIVE;
            toRestore.progress = 0;
            toRestore.paymentMethod = 'wallet';
            toRestore.paidAmount = priceNum;
            saved = await manager.save(Enrollment, toRestore);
          } else {
            // New enrollment
            const enrollment = manager.create(Enrollment, {
              studentId,
              courseId,
              status: status ?? EnrollmentStatus.ACTIVE,
              progress: 0,
              paymentMethod: 'wallet',
              paidAmount: priceNum,
            });
            saved = await manager.save(Enrollment, enrollment);
          }

          await this.instructorEarningService.createEarning(
            saved.id,
            courseId,
            course.instructorId,
            manager,
          );

          await this.updateCourseStudentCountInTransaction(courseId, manager);

          const reloaded = await manager.findOne(Enrollment, {
            where: { id: saved.id, deletedAt: IsNull() },
            relations: ['student', 'course', 'course.instructor', 'course.category'],
          });

          if (!reloaded) {
            throw new NotFoundException(`Enrollment with ID ${saved.id} not found`);
          }

          // Fire notification (non-blocking)
          this.notificationEvents.onEnrollmentSuccess(
            studentId,
            student.fullName || student.email,
            courseId,
            course.title,
            course.instructorId,
          );

          return reloaded;
        });
      } catch (err: unknown) {
        if (err instanceof NotFoundException || err instanceof BadRequestException || err instanceof ConflictException) {
          throw err;
        }
        const code = (err as any)?.code ?? (err as any)?.driverError?.code;
        if (code === '23505') {
          throw new ConflictException('You are already enrolled in this course.');
        }
        throw err;
      }
      }
    }

    // Free enrollment (no payment)
    const enrollment = this.enrollments.create({
      studentId,
      courseId,
      status: status ?? EnrollmentStatus.ACTIVE,
      progress: 0,
      paymentMethod: 'free',
    });

    const saved = await this.enrollments.save(enrollment);

    // Update course student count
    await this.updateCourseStudentCount(courseId);

    // Fire notification (non-blocking)
    this.notificationEvents.onEnrollmentSuccess(
      studentId,
      student.fullName || student.email,
      courseId,
      course.title,
      course.instructorId,
    );

    return this.findOne(saved.id);
  }

  async update(
    id: string,
    data: {
      status?: EnrollmentStatus;
      progress?: number;
      completedAt?: Date | null;
    },
  ): Promise<Enrollment> {
    const enrollment = await this.findOne(id);

    if (data.status !== undefined) {
      enrollment.status = data.status;
      if (data.status === EnrollmentStatus.COMPLETED && !enrollment.completedAt) {
        enrollment.completedAt = new Date();
      } else if (data.status !== EnrollmentStatus.COMPLETED) {
        enrollment.completedAt = undefined;
      }
    }

    if (data.progress !== undefined) {
      if (data.progress < 0 || data.progress > 100) {
        throw new BadRequestException('Progress must be between 0 and 100');
      }
      enrollment.progress = data.progress;
      if (data.progress === 100 && enrollment.status !== EnrollmentStatus.COMPLETED) {
        enrollment.status = EnrollmentStatus.COMPLETED;
        enrollment.completedAt = new Date();

        // Fire course-completed notification (non-blocking)
        const course = await this.courses.findOne({ where: { id: enrollment.courseId } });
        if (course) {
          this.notificationEvents.onCourseCompleted(
            enrollment.studentId,
            course.title,
            course.id,
          );
        }
      }
    }

    if (data.completedAt !== undefined) {
      enrollment.completedAt = data.completedAt ?? undefined;
    }

    enrollment.lastAccessedAt = new Date();

    return this.enrollments.save(enrollment);
  }

  async delete(id: string): Promise<void> {
    const enrollment = await this.findOne(id);
    await this.enrollments.softRemove(enrollment);

    // Update course student count
    await this.updateCourseStudentCount(enrollment.courseId);
  }

  private async updateCourseStudentCount(courseId: string): Promise<void> {
    const count = await this.enrollments.count({
      where: {
        courseId,
        deletedAt: IsNull(),
        status: EnrollmentStatus.ACTIVE,
      },
    });

    await this.courses.update(courseId, { studentCount: count });
  }

  private async updateCourseStudentCountInTransaction(
    courseId: string,
    manager: EntityManager,
  ): Promise<void> {
    const count = await manager.count(Enrollment, {
      where: {
        courseId,
        deletedAt: IsNull(),
        status: EnrollmentStatus.ACTIVE,
      },
    });

    await manager.update(Course, { id: courseId }, { studentCount: count });
  }
}
