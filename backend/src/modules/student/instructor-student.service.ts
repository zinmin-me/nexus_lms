import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { User, UserRole } from '../user/user.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { Course } from '../course/course.entity';
import { LessonProgress } from './lesson-progress.entity';

@Injectable()
export class InstructorStudentService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
  ) {}

  /**
   * Get students enrolled in instructor's courses
   */
  async getCourseStudents(courseId: string, instructorId: string) {
    // Verify instructor owns the course
    const course = await this.courses.findOne({
      where: { id: courseId, deletedAt: IsNull() },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    if (course.instructorId !== instructorId) {
      throw new ForbiddenException(
        'You can only view students for your own courses',
      );
    }

    // Get enrollments for this course
    const enrollments = await this.enrollments.find({
      where: {
        courseId,
        deletedAt: IsNull(),
        status: EnrollmentStatus.ACTIVE,
      },
      relations: ['student'],
      order: { createdAt: 'DESC' },
    });

    return enrollments.map((e) => ({
      enrollmentId: e.id,
      studentId: e.studentId,
      studentName: e.student.fullName || e.student.email,
      studentEmail: e.student.email,
      enrollmentDate: e.createdAt,
      progress: e.progress,
      lastActivity: e.lastAccessedAt || e.updatedAt,
      status: e.status,
    }));
  }

  /**
   * Get all students across all instructor's courses
   */
  async getAllMyStudents(instructorId: string) {
    // Get all courses by this instructor
    const courses = await this.courses.find({
      where: { instructorId, deletedAt: IsNull() },
    });

    const courseIds = courses.map((c) => c.id);

    if (courseIds.length === 0) {
      return [];
    }

    // Get all enrollments for these courses
    const enrollments = await this.enrollments
      .createQueryBuilder('enrollment')
      .where('enrollment.courseId IN (:...courseIds)', { courseIds })
      .andWhere('enrollment.deletedAt IS NULL')
      .andWhere('enrollment.status = :status', { status: EnrollmentStatus.ACTIVE })
      .leftJoinAndSelect('enrollment.student', 'student')
      .leftJoinAndSelect('enrollment.course', 'course')
      .orderBy('enrollment.createdAt', 'DESC')
      .getMany();

    // Group by student
    const studentMap = new Map<string, any>();

    for (const enrollment of enrollments) {
      const studentId = enrollment.studentId;
      if (!studentMap.has(studentId)) {
        studentMap.set(studentId, {
          studentId,
          studentName: enrollment.student.fullName || enrollment.student.email,
          studentEmail: enrollment.student.email,
          courses: [],
          totalEnrollments: 0,
        });
      }

      const student = studentMap.get(studentId)!;
      student.courses.push({
        courseId: enrollment.courseId,
        courseTitle: enrollment.course.title,
        enrollmentId: enrollment.id,
        progress: enrollment.progress,
        enrollmentDate: enrollment.createdAt,
        lastActivity: enrollment.lastAccessedAt || enrollment.updatedAt,
      });
      student.totalEnrollments = student.courses.length;
    }

    return Array.from(studentMap.values());
  }

  /**
   * Get student progress for a specific course
   */
  async getStudentProgress(
    courseId: string,
    studentId: string,
    instructorId: string,
  ) {
    // Verify instructor owns the course
    const course = await this.courses.findOne({
      where: { id: courseId, deletedAt: IsNull() },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    if (course.instructorId !== instructorId) {
      throw new ForbiddenException(
        'You can only view students for your own courses',
      );
    }

    // Get enrollment
    const enrollment = await this.enrollments.findOne({
      where: {
        courseId,
        studentId,
        deletedAt: IsNull(),
      },
      relations: ['student'],
    });

    if (!enrollment) {
      throw new NotFoundException(
        'Student is not enrolled in this course',
      );
    }

    // Get lesson progress
    const progress = await this.lessonProgress.find({
      where: {
        enrollmentId: enrollment.id,
      },
      relations: ['lesson'],
      order: { createdAt: 'ASC' },
    });

    return {
      enrollmentId: enrollment.id,
      studentId: enrollment.studentId,
      studentName: enrollment.student.fullName || enrollment.student.email,
      studentEmail: enrollment.student.email,
      courseId: enrollment.courseId,
      courseTitle: course.title,
      overallProgress: enrollment.progress,
      enrollmentDate: enrollment.createdAt,
      lastActivity: enrollment.lastAccessedAt || enrollment.updatedAt,
      lessonProgress: progress.map((p) => ({
        lessonId: p.lessonId,
        lessonTitle: p.lesson.title,
        status: p.status,
        watchPercentage: p.watchPercentage,
        watchDurationSeconds: p.watchDurationSeconds,
        startedAt: p.startedAt,
        completedAt: p.completedAt,
        lastAccessedAt: p.lastAccessedAt,
      })),
    };
  }
}
