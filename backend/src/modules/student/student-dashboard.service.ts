import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThanOrEqual, LessThanOrEqual, In } from 'typeorm';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { Course, CourseStatus } from '../course/course.entity';
import { Lesson } from '../lesson/lesson.entity';
import { LessonProgress, ProgressStatus } from './lesson-progress.entity';
import { Section } from '../section/section.entity';
import { QuizService } from '../quiz/quiz.service';

export interface ContinueLearning {
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string;
  enrollmentId: string;
  progress: number;
  lastLessonId?: string;
  lastLessonTitle?: string;
  lastSectionId?: string;
  lastAccessedAt?: Date;
  hasProgress: boolean;
}

export interface CourseCard {
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string;
  enrollmentId: string;
  progress: number;
  status: 'in_progress' | 'not_started' | 'completed';
  lastAccessedAt?: Date;
  completedAt?: Date;
  /** When all lessons done and course has quiz; link to take quiz. */
  canTakeQuiz?: boolean;
  /** Student has passed the course quiz. */
  quizCompleted?: boolean;
  /** Course quiz ID for /student/courses/:courseId/quiz. */
  courseQuizId?: string;
}

export interface ProgressAchievement {
  overallCompletionPercent: number;
  completedCoursesCount: number;
  totalEnrolledCourses: number;
  certificatesEarned: number; // For now, same as completed courses
  totalLessonsCompleted: number;
  totalLessonsEnrolled: number;
}

export interface LearningReminder {
  courseId: string;
  courseTitle: string;
  courseThumbnail?: string;
  enrollmentId: string;
  daysSinceLastAccess: number;
  nextLessonId?: string;
  nextLessonTitle?: string;
  message: string;
}

export interface DashboardNotification {
  id: string;
  type: 'announcement' | 'new_lesson' | 'instructor_reply' | 'system';
  title: string;
  message: string;
  courseId?: string;
  courseTitle?: string;
  timestamp: Date;
  isRead: boolean;
  priority: 'high' | 'medium' | 'low';
}

export interface StudentDashboardData {
  continueLearning: ContinueLearning | null;
  myCourses: {
    inProgress: CourseCard[];
    notStarted: CourseCard[];
    completed: CourseCard[];
  };
  progressAchievements: ProgressAchievement;
  learningReminders: LearningReminder[];
  notifications: DashboardNotification[];
}

@Injectable()
export class StudentDashboardService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    @Inject(forwardRef(() => QuizService))
    private readonly quizService: QuizService,
  ) {}

  async getDashboardData(studentId: string): Promise<StudentDashboardData> {
    try {
      const [continueLearning, myCourses, progressAchievements, learningReminders, notifications] =
        await Promise.all([
          this.getContinueLearning(studentId),
          this.getMyCourses(studentId),
          this.getProgressAchievements(studentId),
          this.getLearningReminders(studentId),
          this.getNotifications(studentId),
        ]);

      return {
        continueLearning,
        myCourses,
        progressAchievements,
        learningReminders,
        notifications,
      };
    } catch (error) {
      console.error('Error fetching student dashboard data:', error);
      return this.getEmptyDashboard();
    }
  }

  private async getContinueLearning(
    studentId: string,
  ): Promise<ContinueLearning | null> {
    // Get the most recently accessed enrollment
    const enrollment = await this.enrollments.findOne({
      where: {
        studentId,
        status: EnrollmentStatus.ACTIVE,
        deletedAt: IsNull(),
      },
      relations: ['course'],
      order: {
        lastAccessedAt: 'DESC',
        updatedAt: 'DESC',
      },
    });

    if (!enrollment?.course) {
      return null;
    }

    // Get the last accessed lesson progress
    const lastProgress = await this.lessonProgress.findOne({
      where: {
        enrollmentId: enrollment.id,
        studentId,
      },
      relations: ['lesson', 'lesson.section'],
      order: {
        lastAccessedAt: 'DESC',
        updatedAt: 'DESC',
      },
    });

    return {
      courseId: enrollment.courseId,
      courseTitle: enrollment.course.title,
      courseThumbnail: enrollment.course.thumbnailUrl,
      enrollmentId: enrollment.id,
      progress: enrollment.progress,
      lastLessonId: lastProgress?.lessonId,
      lastLessonTitle: lastProgress?.lesson?.title,
      lastSectionId: lastProgress?.lesson?.sectionId,
      lastAccessedAt: enrollment.lastAccessedAt || enrollment.updatedAt,
      hasProgress: !!lastProgress,
    };
  }

  private async getMyCourses(studentId: string): Promise<{
    inProgress: CourseCard[];
    notStarted: CourseCard[];
    completed: CourseCard[];
  }> {
    const enrollments = await this.enrollments
      .createQueryBuilder('enrollment')
      .innerJoinAndSelect('enrollment.course', 'course')
      .where('enrollment.studentId = :studentId', { studentId })
      .andWhere('enrollment.deletedAt IS NULL')
      .andWhere('course.deletedAt IS NULL')
      .orderBy('enrollment.lastAccessedAt', 'DESC', 'NULLS LAST')
      .addOrderBy('enrollment.updatedAt', 'DESC')
      .getMany();

    const inProgress: CourseCard[] = [];
    const notStarted: CourseCard[] = [];
    const completed: CourseCard[] = [];

    for (const enrollment of enrollments) {
      const course = enrollment.course;
      if (!course) continue;

      const quizInfo = await this.quizService.getCourseQuizInfoForEnrollment(
        enrollment.id,
        enrollment.courseId,
        studentId,
      );

      const card: CourseCard = {
        courseId: enrollment.courseId,
        courseTitle: course.title,
        courseThumbnail: course.thumbnailUrl,
        enrollmentId: enrollment.id,
        progress: enrollment.progress,
        status:
          enrollment.status === EnrollmentStatus.COMPLETED
            ? 'completed'
            : enrollment.progress > 0
              ? 'in_progress'
              : 'not_started',
        lastAccessedAt: enrollment.lastAccessedAt,
        completedAt: enrollment.completedAt,
        canTakeQuiz: quizInfo.canTakeQuiz,
        quizCompleted: quizInfo.quizCompleted,
        courseQuizId: quizInfo.courseQuizId ?? undefined,
      };

      if (enrollment.status === EnrollmentStatus.COMPLETED) {
        completed.push(card);
      } else if (enrollment.progress > 0) {
        inProgress.push(card);
      } else {
        notStarted.push(card);
      }
    }

    return { inProgress, notStarted, completed };
  }

  private async getProgressAchievements(
    studentId: string,
  ): Promise<ProgressAchievement> {
    // Get all enrollments
    const enrollments = await this.enrollments.find({
      where: {
        studentId,
        deletedAt: IsNull(),
      },
    });

    const totalEnrolledCourses = enrollments.length;
    const completedCoursesCount = enrollments.filter(
      (e) => e.status === EnrollmentStatus.COMPLETED,
    ).length;

    // Calculate overall completion percentage
    const totalProgress = enrollments.reduce((sum, e) => sum + e.progress, 0);
    const overallCompletionPercent =
      totalEnrolledCourses > 0
        ? Math.round(totalProgress / totalEnrolledCourses)
        : 0;

    // Get total lessons completed
    const lessonProgresses = await this.lessonProgress.find({
      where: {
        studentId,
        status: ProgressStatus.COMPLETED,
      },
    });

    const totalLessonsCompleted = lessonProgresses.length;

    // Get total lessons across all enrolled courses
    const courseIds = enrollments.map((e) => e.courseId);
    let totalLessonsEnrolled = 0;

    if (courseIds.length > 0) {
      const courses = await this.courses.find({
        where: {
          id: In(courseIds),
          deletedAt: IsNull(),
        },
        relations: ['sections', 'sections.lessons'],
      });

      for (const course of courses) {
        for (const section of course.sections || []) {
          if (section.isPublished && !section.deletedAt) {
            const publishedLessons = (section.lessons || []).filter(
              (l) => l.isPublished && !l.deletedAt,
            );
            totalLessonsEnrolled += publishedLessons.length;
          }
        }
      }
    }

    return {
      overallCompletionPercent,
      completedCoursesCount,
      totalEnrolledCourses,
      certificatesEarned: completedCoursesCount, // For now, same as completed courses
      totalLessonsCompleted,
      totalLessonsEnrolled,
    };
  }

  private async getLearningReminders(
    studentId: string,
  ): Promise<LearningReminder[]> {
    const reminders: LearningReminder[] = [];

    // Get enrollments that haven't been accessed recently (more than 3 days)
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const enrollments = await this.enrollments.find({
      where: {
        studentId,
        status: EnrollmentStatus.ACTIVE,
        deletedAt: IsNull(),
      },
      relations: ['course'],
    });

    for (const enrollment of enrollments) {
      if (!enrollment.course) continue;
      const lastAccess = enrollment.lastAccessedAt || enrollment.createdAt;
      const daysSince = Math.floor(
        (Date.now() - lastAccess.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (daysSince >= 3 && enrollment.progress < 100) {
        const nextLesson = await this.getNextLesson(
          enrollment.id,
          enrollment.courseId,
        );

        reminders.push({
          courseId: enrollment.courseId,
          courseTitle: enrollment.course.title,
          courseThumbnail: enrollment.course.thumbnailUrl,
          enrollmentId: enrollment.id,
          daysSinceLastAccess: daysSince,
          nextLessonId: nextLesson?.id,
          nextLessonTitle: nextLesson?.title,
          message:
            daysSince >= 7
              ? `You haven't accessed this course in ${daysSince} days. Continue your learning journey!`
              : `It's been ${daysSince} days since you last accessed this course. Pick up where you left off!`,
        });
      }
    }

    // Sort by days since last access (most urgent first)
    return reminders.sort((a, b) => b.daysSinceLastAccess - a.daysSinceLastAccess);
  }

  private async getNextLesson(
    enrollmentId: string,
    courseId: string,
  ): Promise<{ id: string; title: string } | null> {
    // Get all sections and lessons for the course
    const sections = await this.sections.find({
      where: {
        courseId,
        isPublished: true,
        deletedAt: IsNull(),
      },
      relations: ['lessons'],
      order: { order: 'ASC' },
    });

    // Get all completed lesson progress
    const completedProgress = await this.lessonProgress.find({
      where: {
        enrollmentId,
        status: ProgressStatus.COMPLETED,
      },
    });

    const completedLessonIds = new Set(completedProgress.map((p) => p.lessonId));

    // Find first incomplete lesson
    for (const section of sections) {
      const lessons = (section.lessons || [])
        .filter((l) => l.isPublished && !l.deletedAt)
        .sort((a, b) => a.order - b.order);

      for (const lesson of lessons) {
        if (!completedLessonIds.has(lesson.id)) {
          return { id: lesson.id, title: lesson.title };
        }
      }
    }

    return null;
  }

  private async getNotifications(
    studentId: string,
  ): Promise<DashboardNotification[]> {
    const notifications: DashboardNotification[] = [];

    // For now, we'll create basic notifications based on:
    // 1. New lessons added to enrolled courses
    // 2. System notifications (placeholder)

    // Get all enrolled courses
    const enrollments = await this.enrollments.find({
      where: {
        studentId,
        deletedAt: IsNull(),
      },
      relations: ['course'],
    });

    const courseIds = enrollments.map((e) => e.courseId);

    if (courseIds.length > 0) {
      // Get recently added lessons (last 7 days) in enrolled courses
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const recentLessons = await this.lessons
        .createQueryBuilder('lesson')
        .innerJoinAndSelect('lesson.section', 'section')
        .innerJoin('section.course', 'course')
        .where('course.id IN (:...courseIds)', { courseIds })
        .andWhere('lesson.isPublished = :isPublished', { isPublished: true })
        .andWhere('lesson.createdAt >= :sevenDaysAgo', { sevenDaysAgo })
        .andWhere('lesson.deletedAt IS NULL')
        .andWhere('section.deletedAt IS NULL')
        .andWhere('course.deletedAt IS NULL')
        .orderBy('lesson.createdAt', 'DESC')
        .limit(10)
        .getMany();

      for (const lesson of recentLessons) {
        const section = lesson.section;
        if (!section) continue;
        const enrollment = enrollments.find((e) => e.courseId === section.courseId);
        if (!enrollment?.course) continue;
        notifications.push({
          id: `new_lesson_${lesson.id}`,
          type: 'new_lesson',
          title: 'New Lesson Added',
          message: `A new lesson "${lesson.title}" has been added to "${enrollment.course.title}"`,
          courseId: enrollment.courseId,
          courseTitle: enrollment.course.title,
          timestamp: lesson.createdAt,
          isRead: false,
          priority: 'medium',
        });
      }
    }

    // Sort by timestamp (most recent first)
    return notifications.sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime(),
    );
  }

  private getEmptyDashboard(): StudentDashboardData {
    return {
      continueLearning: null,
      myCourses: {
        inProgress: [],
        notStarted: [],
        completed: [],
      },
      progressAchievements: {
        overallCompletionPercent: 0,
        completedCoursesCount: 0,
        totalEnrolledCourses: 0,
        certificatesEarned: 0,
        totalLessonsCompleted: 0,
        totalLessonsEnrolled: 0,
      },
      learningReminders: [],
      notifications: [],
    };
  }
}
