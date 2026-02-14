import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, IsNull } from 'typeorm';
import { CourseRating } from './course-rating.entity';
import { InstructorRating } from './instructor-rating.entity';
import { Course } from '../course/course.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { User, UserRole } from '../user/user.entity';
import { CreateCourseRatingDto } from './dto/create-course-rating.dto';
import { UpdateCourseRatingDto } from './dto/update-course-rating.dto';
import { CreateInstructorRatingDto } from './dto/create-instructor-rating.dto';
import { UpdateInstructorRatingDto } from './dto/update-instructor-rating.dto';
import { NotificationEventService } from '../notification/notification-event.service';

const MIN_PROGRESS_THRESHOLD = 20; // Minimum 20% progress to rate

@Injectable()
export class RatingService {
  constructor(
    @InjectRepository(CourseRating)
    private readonly courseRatings: Repository<CourseRating>,
    @InjectRepository(InstructorRating)
    private readonly instructorRatings: Repository<InstructorRating>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly notificationEvents: NotificationEventService,
  ) {}

  // ========== COURSE RATING METHODS ==========

  /**
   * Create a course rating
   * Validates: enrollment, progress threshold, no existing rating
   */
  async createCourseRating(
    courseId: string,
    studentId: string,
    dto: CreateCourseRatingDto,
  ): Promise<CourseRating> {
    // Verify course exists
    const course = await this.courses.findOne({
      where: { id: courseId, deletedAt: IsNull() },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    // Verify student is enrolled
    const enrollment = await this.enrollments.findOne({
      where: {
        courseId,
        studentId,
        status: EnrollmentStatus.ACTIVE,
        deletedAt: IsNull(),
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'You must be enrolled in this course to rate it',
      );
    }

    // Check progress threshold (20%)
    if (enrollment.progress < MIN_PROGRESS_THRESHOLD) {
      throw new BadRequestException(
        `You must complete at least ${MIN_PROGRESS_THRESHOLD}% of the course to rate it`,
      );
    }

    // Check if rating already exists
    const existingRating = await this.courseRatings.findOne({
      where: { courseId, studentId },
    });

    if (existingRating) {
      throw new ConflictException(
        'You have already rated this course. You can edit your rating within 24 hours.',
      );
    }

    // Create rating
    const rating = this.courseRatings.create({
      courseId,
      studentId,
      rating: dto.rating,
      reviewText: dto.reviewText,
      contentQuality: dto.contentQuality,
      clarity: dto.clarity,
      practicalValue: dto.practicalValue,
      overallSatisfaction: dto.overallSatisfaction,
    });

    const savedRating = await this.courseRatings.save(rating);

    // Update course aggregates
    await this.updateCourseRatingAggregates(courseId);

    // Notify instructor about new review
    const student = await this.users.findOne({ where: { id: studentId } });
    this.notificationEvents.onNewReview(
      course.instructorId,
      student?.fullName || 'A student',
      course.title,
      dto.rating,
      courseId,
    );

    return savedRating;
  }

  /**
   * Update a course rating (within 24 hours)
   */
  async updateCourseRating(
    courseId: string,
    studentId: string,
    dto: UpdateCourseRatingDto,
  ): Promise<CourseRating> {
    const rating = await this.courseRatings.findOne({
      where: { courseId, studentId },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    // Check if can be edited (24 hours)
    if (!rating.canBeEdited()) {
      throw new BadRequestException(
        'Rating can only be edited within 24 hours of creation',
      );
    }

    // Update rating
    Object.assign(rating, dto);
    const updatedRating = await this.courseRatings.save(rating);

    // Update course aggregates
    await this.updateCourseRatingAggregates(courseId);

    return updatedRating;
  }

  /**
   * Get course ratings with pagination and filters
   */
  async getCourseRatings(
    courseId: string,
    options?: {
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'highest' | 'lowest';
      includeHidden?: boolean;
    },
  ) {
    const page = options?.page || 1;
    const limit = options?.limit || 10;
    const skip = (page - 1) * limit;

    const queryBuilder = this.courseRatings
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.student', 'student')
      .where('rating.courseId = :courseId', { courseId });

    // Filter hidden reviews (unless admin)
    if (!options?.includeHidden) {
      queryBuilder.andWhere('rating.isHidden = :isHidden', { isHidden: false });
    }

    // Sorting
    switch (options?.sortBy) {
      case 'highest':
        queryBuilder.orderBy('rating.rating', 'DESC');
        break;
      case 'lowest':
        queryBuilder.orderBy('rating.rating', 'ASC');
        break;
      case 'newest':
      default:
        queryBuilder.orderBy('rating.createdAt', 'DESC');
        break;
    }

    const [ratings, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      ratings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin: Get all course ratings across all courses (paginated)
   */
  async getAllCourseRatings(options?: {
    page?: number;
    limit?: number;
    sortBy?: 'newest' | 'highest' | 'lowest';
  }) {
    const page = options?.page || 1;
    const limit = options?.limit || 20;
    const skip = (page - 1) * limit;

    const queryBuilder = this.courseRatings
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.student', 'student')
      .leftJoinAndSelect('rating.course', 'course');

    switch (options?.sortBy) {
      case 'highest':
        queryBuilder.orderBy('rating.rating', 'DESC');
        break;
      case 'lowest':
        queryBuilder.orderBy('rating.rating', 'ASC');
        break;
      case 'newest':
      default:
        queryBuilder.orderBy('rating.createdAt', 'DESC');
        break;
    }

    const [ratings, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      ratings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get a student's rating for a course
   */
  async getStudentCourseRating(
    courseId: string,
    studentId: string,
  ): Promise<CourseRating | null> {
    const rating = await this.courseRatings.findOne({
      where: { courseId, studentId },
      relations: ['student'],
    });
    return rating || null;
  }

  /**
   * Get a student's rating for an instructor
   */
  async getStudentInstructorRating(
    instructorId: string,
    studentId: string,
  ): Promise<InstructorRating | null> {
    const rating = await this.instructorRatings.findOne({
      where: { instructorId, studentId },
      relations: ['student'],
    });
    return rating || null;
  }

  /**
   * Get course rating statistics
   */
  async getCourseRatingStats(courseId: string) {
    const ratings = await this.courseRatings.find({
      where: { courseId, isHidden: false },
    });

    if (ratings.length === 0) {
      return {
        average: 0,
        count: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      };
    }

    const sum = ratings.reduce((acc, r) => acc + Number(r.rating), 0);
    const average = sum / ratings.length;

    // Distribution by star rating
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    ratings.forEach((r) => {
      const star = Math.round(Number(r.rating));
      if (star >= 1 && star <= 5) {
        distribution[star as keyof typeof distribution]++;
      }
    });

    return {
      average: Number(average.toFixed(2)),
      count: ratings.length,
      distribution,
    };
  }

  /**
   * Update course rating aggregates (denormalized)
   */
  private async updateCourseRatingAggregates(courseId: string): Promise<void> {
    const stats = await this.getCourseRatingStats(courseId);

    await this.courses.update(courseId, {
      rating: stats.average > 0 ? stats.average : undefined,
      reviewCount: stats.count,
    });
  }

  // ========== INSTRUCTOR RATING METHODS ==========

  /**
   * Create an instructor rating
   * Student must have completed at least one course by the instructor
   */
  async createInstructorRating(
    instructorId: string,
    studentId: string,
    dto: CreateInstructorRatingDto,
  ): Promise<InstructorRating> {
    // Verify instructor exists and is an instructor
    const instructor = await this.users.findOne({
      where: { id: instructorId },
    });

    if (!instructor) {
      throw new NotFoundException(`Instructor with ID ${instructorId} not found`);
    }

    if (instructor.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException('User is not an instructor');
    }

    // Verify student has completed at least one course by this instructor
    const completedEnrollments = await this.enrollments.find({
      where: {
        studentId,
        status: EnrollmentStatus.COMPLETED,
        deletedAt: IsNull(),
      },
      relations: ['course'],
    });

    const hasCompletedCourse = completedEnrollments.some(
      (e) => e.course.instructorId === instructorId,
    );

    if (!hasCompletedCourse) {
      throw new ForbiddenException(
        'You must complete at least one course by this instructor to rate them',
      );
    }

    // Check if rating already exists
    const existingRating = await this.instructorRatings.findOne({
      where: { instructorId, studentId },
    });

    if (existingRating) {
      throw new ConflictException(
        'You have already rated this instructor. You can edit your rating within 24 hours.',
      );
    }

    // Create rating
    const rating = this.instructorRatings.create({
      instructorId,
      studentId,
      rating: dto.rating,
      reviewText: dto.reviewText,
      teachingClarity: dto.teachingClarity,
      communication: dto.communication,
      knowledge: dto.knowledge,
      supportiveness: dto.supportiveness,
    });

    const savedRating = await this.instructorRatings.save(rating);

    // Update instructor aggregates
    await this.updateInstructorRatingAggregates(instructorId);

    return savedRating;
  }

  /**
   * Update an instructor rating (within 24 hours)
   */
  async updateInstructorRating(
    instructorId: string,
    studentId: string,
    dto: UpdateInstructorRatingDto,
  ): Promise<InstructorRating> {
    const rating = await this.instructorRatings.findOne({
      where: { instructorId, studentId },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    // Check if can be edited (24 hours)
    if (!rating.canBeEdited()) {
      throw new BadRequestException(
        'Rating can only be edited within 24 hours of creation',
      );
    }

    // Update rating
    Object.assign(rating, dto);
    const updatedRating = await this.instructorRatings.save(rating);

    // Update instructor aggregates
    await this.updateInstructorRatingAggregates(instructorId);

    return updatedRating;
  }

  /**
   * Get instructor ratings with pagination
   */
  async getInstructorRatings(
    instructorId: string,
    options?: {
      page?: number;
      limit?: number;
      sortBy?: 'newest' | 'highest' | 'lowest';
      includeHidden?: boolean;
    },
  ) {
    const page = options?.page || 1;
    const limit = options?.limit || 10;
    const skip = (page - 1) * limit;

    const queryBuilder = this.instructorRatings
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.student', 'student')
      .where('rating.instructorId = :instructorId', { instructorId });

    // Filter hidden reviews (unless admin)
    if (!options?.includeHidden) {
      queryBuilder.andWhere('rating.isHidden = :isHidden', { isHidden: false });
    }

    // Sorting
    switch (options?.sortBy) {
      case 'highest':
        queryBuilder.orderBy('rating.rating', 'DESC');
        break;
      case 'lowest':
        queryBuilder.orderBy('rating.rating', 'ASC');
        break;
      case 'newest':
      default:
        queryBuilder.orderBy('rating.createdAt', 'DESC');
        break;
    }

    const [ratings, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      ratings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin: Get all instructor ratings across all instructors (paginated)
   */
  async getAllInstructorRatings(options?: {
    page?: number;
    limit?: number;
    sortBy?: 'newest' | 'highest' | 'lowest';
  }) {
    const page = options?.page || 1;
    const limit = options?.limit || 20;
    const skip = (page - 1) * limit;

    const queryBuilder = this.instructorRatings
      .createQueryBuilder('rating')
      .leftJoinAndSelect('rating.student', 'student')
      .leftJoinAndSelect('rating.instructor', 'instructor');

    switch (options?.sortBy) {
      case 'highest':
        queryBuilder.orderBy('rating.rating', 'DESC');
        break;
      case 'lowest':
        queryBuilder.orderBy('rating.rating', 'ASC');
        break;
      case 'newest':
      default:
        queryBuilder.orderBy('rating.createdAt', 'DESC');
        break;
    }

    const [ratings, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      ratings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get instructor rating statistics
   */
  async getInstructorRatingStats(instructorId: string) {
    const ratings = await this.instructorRatings.find({
      where: { instructorId, isHidden: false },
    });

    if (ratings.length === 0) {
      return {
        average: 0,
        count: 0,
        distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      };
    }

    const sum = ratings.reduce((acc, r) => acc + Number(r.rating), 0);
    const average = sum / ratings.length;

    // Distribution by star rating
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    ratings.forEach((r) => {
      const star = Math.round(Number(r.rating));
      if (star >= 1 && star <= 5) {
        distribution[star as keyof typeof distribution]++;
      }
    });

    return {
      average: Number(average.toFixed(2)),
      count: ratings.length,
      distribution,
    };
  }

  /**
   * Update instructor rating aggregates
   * Note: This could be stored in instructor_profile if needed
   */
  private async updateInstructorRatingAggregates(
    instructorId: string,
  ): Promise<void> {
    // For now, we calculate on-the-fly
    // Could be denormalized to instructor_profile table if needed
  }

  // ========== ADMIN METHODS ==========

  /**
   * Hide/unhide a course rating (admin only)
   */
  async toggleCourseRatingVisibility(
    ratingId: string,
    isHidden: boolean,
  ): Promise<CourseRating> {
    const rating = await this.courseRatings.findOne({
      where: { id: ratingId },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    rating.isHidden = isHidden;
    const updated = await this.courseRatings.save(rating);

    // Update aggregates
    await this.updateCourseRatingAggregates(rating.courseId);

    return updated;
  }

  /**
   * Hide/unhide an instructor rating (admin only)
   */
  async toggleInstructorRatingVisibility(
    ratingId: string,
    isHidden: boolean,
  ): Promise<InstructorRating> {
    const rating = await this.instructorRatings.findOne({
      where: { id: ratingId },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    rating.isHidden = isHidden;
    const updated = await this.instructorRatings.save(rating);

    // Update aggregates
    await this.updateInstructorRatingAggregates(rating.instructorId);

    return updated;
  }

  /**
   * Delete a course rating (admin only)
   */
  async deleteCourseRating(ratingId: string): Promise<void> {
    const rating = await this.courseRatings.findOne({
      where: { id: ratingId },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    const courseId = rating.courseId;
    await this.courseRatings.remove(rating);

    // Update aggregates
    await this.updateCourseRatingAggregates(courseId);
  }

  /**
   * Delete an instructor rating (admin only)
   */
  async deleteInstructorRating(ratingId: string): Promise<void> {
    const rating = await this.instructorRatings.findOne({
      where: { id: ratingId },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    const instructorId = rating.instructorId;
    await this.instructorRatings.remove(rating);

    // Update aggregates
    await this.updateInstructorRatingAggregates(instructorId);
  }
}
