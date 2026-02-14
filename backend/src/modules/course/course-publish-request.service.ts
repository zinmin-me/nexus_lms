import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { CoursePublishRequest, PublishRequestStatus } from './course-publish-request.entity';
import { Course, CourseStatus } from './course.entity';
import { User, UserRole } from '../user/user.entity';
import { Section } from '../section/section.entity';
import { Lesson } from '../lesson/lesson.entity';
import { NotificationEventService } from '../notification/notification-event.service';

@Injectable()
export class CoursePublishRequestService {
  constructor(
    @InjectRepository(CoursePublishRequest)
    private readonly requests: Repository<CoursePublishRequest>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    private readonly notificationEvents: NotificationEventService,
  ) {}

  /**
   * Create a publish request for a course (instructor only)
   */
  async createRequest(courseId: string, instructorId: string): Promise<CoursePublishRequest> {
    const course = await this.courses.findOne({
      where: { id: courseId, deletedAt: IsNull() },
      relations: ['instructor'],
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    // Verify ownership
    if (course.instructorId !== instructorId) {
      throw new ForbiddenException('You can only request to publish your own courses');
    }

    // Check if course is already published
    if (course.status === CourseStatus.PUBLISHED) {
      throw new BadRequestException('Course is already published');
    }

    // Check if there's already a pending request
    const existingRequest = await this.requests.findOne({
      where: {
        courseId,
        status: PublishRequestStatus.PENDING,
      },
    });

    if (existingRequest) {
      throw new BadRequestException('A pending publish request already exists for this course');
    }

    // Validate: Course must have at least 1 section
    const sectionCount = await this.sections.count({
      where: {
        courseId: course.id,
        deletedAt: IsNull(),
      },
    });
    if (sectionCount === 0) {
      throw new BadRequestException(
        'Cannot request publish: A course must have at least 1 section to be published',
      );
    }

    // Validate: Each section must have at least 1 lesson
    const sections = await this.sections.find({
      where: {
        courseId: course.id,
        deletedAt: IsNull(),
      },
    });

    for (const section of sections) {
      const lessonCount = await this.lessons.count({
        where: {
          sectionId: section.id,
          deletedAt: IsNull(),
        },
      });
      if (lessonCount === 0) {
        throw new BadRequestException(
          `Section "${section.title}" must have at least 1 lesson before the course can be published`,
        );
      }
    }

    const request = this.requests.create({
      courseId,
      instructorId,
      status: PublishRequestStatus.PENDING,
    });

    const saved = await this.requests.save(request);

    // Notify admins
    this.notificationEvents.onNewPublishRequest(
      course.instructor?.fullName || course.instructor?.email || 'An instructor',
      course.title,
      saved.id,
    );

    return saved;
  }

  /**
   * Get all pending requests (admin only)
   */
  async getPendingRequests(): Promise<CoursePublishRequest[]> {
    return this.requests.find({
      where: {
        status: PublishRequestStatus.PENDING,
      },
      relations: ['course', 'course.instructor', 'instructor'],
      order: {
        createdAt: 'DESC',
      },
    });
  }

  /**
   * Get requests for a specific instructor
   */
  async getInstructorRequests(instructorId: string): Promise<CoursePublishRequest[]> {
    return this.requests.find({
      where: {
        instructorId,
      },
      relations: ['course', 'reviewer'],
      order: {
        createdAt: 'DESC',
      },
    });
  }

  /**
   * Approve a publish request (admin only)
   */
  async approveRequest(requestId: string, adminId: string): Promise<Course> {
    const request = await this.requests.findOne({
      where: { id: requestId },
      relations: ['course'],
    });

    if (!request) {
      throw new NotFoundException(`Publish request with ID ${requestId} not found`);
    }

    if (request.status !== PublishRequestStatus.PENDING) {
      throw new BadRequestException('Request is not pending');
    }

    // Update request status
    request.status = PublishRequestStatus.APPROVED;
    request.reviewedBy = adminId;
    request.reviewedAt = new Date();
    await this.requests.save(request);

    // Publish the course
    const course = await this.courses.findOne({
      where: { id: request.courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    course.status = CourseStatus.PUBLISHED;
    const savedCourse = await this.courses.save(course);

    // Notify instructor
    this.notificationEvents.onCourseApproved(
      request.instructorId,
      course.title,
      course.id,
    );

    return savedCourse;
  }

  /**
   * Reject a publish request (admin only)
   */
  async rejectRequest(
    requestId: string,
    adminId: string,
    reason?: string,
  ): Promise<CoursePublishRequest> {
    const request = await this.requests.findOne({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException(`Publish request with ID ${requestId} not found`);
    }

    if (request.status !== PublishRequestStatus.PENDING) {
      throw new BadRequestException('Request is not pending');
    }

    request.status = PublishRequestStatus.REJECTED;
    request.reviewedBy = adminId;
    request.reviewedAt = new Date();
    request.rejectionReason = reason || undefined;

    const saved = await this.requests.save(request);

    // Notify instructor — fetch course title
    const course = await this.courses.findOne({ where: { id: request.courseId } });
    this.notificationEvents.onCourseRejected(
      request.instructorId,
      course?.title || 'your course',
      reason || 'No reason provided',
      request.courseId,
    );

    return saved;
  }

  /**
   * Get request by course ID
   */
  async getRequestByCourseId(courseId: string): Promise<CoursePublishRequest | null> {
    return this.requests.findOne({
      where: { courseId },
      relations: ['reviewer'],
      order: {
        createdAt: 'DESC',
      },
    });
  }
}
