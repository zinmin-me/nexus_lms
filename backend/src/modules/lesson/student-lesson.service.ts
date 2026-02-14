import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In, QueryFailedError } from 'typeorm';
import { Lesson } from './lesson.entity';
import { Section } from '../section/section.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { LessonProgress, ProgressStatus } from '../student/lesson-progress.entity';
import { EnrollmentService } from '../enrollment/enrollment.service';
import { QuizService } from '../quiz/quiz.service';

@Injectable()
export class StudentLessonService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @Inject(forwardRef(() => EnrollmentService))
    private readonly enrollmentService: EnrollmentService,
    @Inject(forwardRef(() => QuizService))
    private readonly quizService: QuizService,
  ) {}

  /**
   * Get lesson with enrollment verification
   */
  async getLessonForStudent(
    lessonId: string,
    studentId: string,
  ): Promise<{
    lesson: Lesson;
    enrollment: Enrollment;
    progress: LessonProgress | null;
    canAccess: boolean;
  }> {
    // Use query builder to ensure we only load non-deleted relations
    const lesson = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoinAndSelect('lesson.section', 'section', 'section.deletedAt IS NULL')
      .innerJoinAndSelect('section.course', 'course', 'course.deletedAt IS NULL')
      .where('lesson.id = :lessonId', { lessonId })
      .andWhere('lesson.deletedAt IS NULL')
      .getOne();

    if (!lesson) {
      throw new NotFoundException(`Lesson with ID ${lessonId} not found`);
    }

    if (!lesson.isPublished) {
      throw new NotFoundException('Lesson is not available');
    }

    // Check if section and course are loaded
    if (!lesson.section) {
      throw new NotFoundException('Lesson section not found');
    }

    if (!lesson.section.course) {
      throw new NotFoundException('Lesson course not found');
    }

    // Verify enrollment
    const enrollment = await this.enrollments.findOne({
      where: {
        courseId: lesson.section.courseId,
        studentId,
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
        deletedAt: IsNull(),
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        'You are not enrolled in this course or enrollment is not active',
      );
    }

    // Check section access
    const section = await this.sections.findOne({
      where: { id: lesson.sectionId, deletedAt: IsNull() },
    });

    if (!section || !section.isPublished) {
      throw new NotFoundException('Section is not available');
    }

    if (section.isLocked) {
      const now = new Date();
      if (!section.unlockAt || section.unlockAt > now) {
        throw new NotFoundException('Section is locked');
      }
    }

    // Get or create progress.
    // NOTE: There is a unique constraint on (enrollmentId, lessonId),
    // so concurrent requests can cause a duplicate key error if both
    // attempt to insert at the same time. We handle that race here.
    let progress = await this.lessonProgress.findOne({
      where: {
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
      },
    });

    if (!progress) {
      try {
        progress = this.lessonProgress.create({
          enrollmentId: enrollment.id,
          studentId,
          lessonId: lesson.id,
          status: ProgressStatus.NOT_STARTED,
        });
        progress = await this.lessonProgress.save(progress);
      } catch (error) {
        // If another request created the record first, just load it.
        if (
          error instanceof QueryFailedError &&
          // Postgres duplicate key error
          (error as any).driverError?.code === '23505'
        ) {
          progress = await this.lessonProgress.findOne({
            where: {
              enrollmentId: enrollment.id,
              lessonId: lesson.id,
            },
          });
        } else {
          throw error;
        }
      }
    }

    if (!progress) {
      throw new Error(
        'Failed to create or load lesson progress record after duplicate check.',
      );
    }

    // Update last accessed
    progress.lastAccessedAt = new Date();
    await this.lessonProgress.save(progress);

    // Update enrollment last accessed
    enrollment.lastAccessedAt = new Date();
    await this.enrollments.save(enrollment);

    return {
      lesson,
      enrollment,
      progress,
      canAccess: true,
    };
  }

  /**
   * Get course structure for sidebar navigation
   */
  async getCourseStructure(
    courseId: string,
    studentId: string,
  ): Promise<Array<{
    section: Section;
    lessons: Array<{
      id: string;
      title: string;
      order: number;
      type: string;
      isPreview: boolean;
      isLocked: boolean;
      progress: LessonProgress | null;
    }>;
  }>> {
    // Verify enrollment
    const enrollment = await this.enrollments.findOne({
      where: {
        courseId,
        studentId,
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
        deletedAt: IsNull(),
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        'You are not enrolled in this course or enrollment is not active',
      );
    }

    // Get all sections
    const sections = await this.sections.find({
      where: {
        courseId,
        isPublished: true,
        deletedAt: IsNull(),
      },
      relations: ['lessons'],
      order: { order: 'ASC' },
    });

    // Get all lesson progress for this enrollment
    const allLessons = sections.flatMap((s) => s.lessons || []);
    const lessonIds = allLessons
      .filter((l) => l.isPublished && !l.deletedAt)
      .map((l) => l.id);

    const progressRecords = await this.lessonProgress.find({
      where: {
        enrollmentId: enrollment.id,
        lessonId: In(lessonIds),
      },
    });

    const progressMap = new Map(
      progressRecords.map((p) => [p.lessonId, p]),
    );

    // Build structure
    return sections.map((section) => {
      const isSectionLocked =
        section.isLocked &&
        (!section.unlockAt || section.unlockAt > new Date());

      const lessons = (section.lessons || [])
        .filter((l) => l.isPublished && !l.deletedAt)
        .sort((a, b) => a.order - b.order)
        .map((lesson) => {
          const progress = progressMap.get(lesson.id) || null;
          // Lesson is locked if section is locked OR previous lessons aren't completed
          let isLocked = isSectionLocked;

          if (!isLocked && lesson.order > 1) {
            // Check if previous lessons in this section are completed
            const previousLessons = (section.lessons || [])
              .filter(
                (l) =>
                  l.isPublished &&
                  !l.deletedAt &&
                  l.order < lesson.order,
              )
              .sort((a, b) => a.order - b.order);

            // Check if all previous lessons are completed
            const allPreviousCompleted = previousLessons.every((prevLesson) => {
              const prevProgress = progressMap.get(prevLesson.id);
              return prevProgress?.status === ProgressStatus.COMPLETED;
            });

            isLocked = !allPreviousCompleted;
          }

          return {
            id: lesson.id,
            title: lesson.title,
            order: lesson.order,
            type: lesson.type,
            isPreview: lesson.isPreview,
            isLocked,
            progress,
          };
        });

      return {
        section,
        lessons,
      };
    });
  }

  /**
   * Update lesson progress
   */
  async updateProgress(
    lessonId: string,
    studentId: string,
    data: {
      status?: ProgressStatus;
      watchPercentage?: number;
      watchDurationSeconds?: number;
      videoTimestamp?: number; // For video resume
    },
  ): Promise<LessonProgress> {
    const lesson = await this.lessons.findOne({
      where: { id: lessonId, deletedAt: IsNull() },
      relations: ['section', 'section.course'],
    });

    if (!lesson) {
      throw new NotFoundException(`Lesson with ID ${lessonId} not found`);
    }

    // Verify enrollment
    const enrollment = await this.enrollments.findOne({
      where: {
        courseId: lesson.section.courseId,
        studentId,
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
        deletedAt: IsNull(),
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        'You are not enrolled in this course or enrollment is not active',
      );
    }

    // Get or create progress
    let progress = await this.lessonProgress.findOne({
      where: {
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
      },
    });

    if (!progress) {
      progress = this.lessonProgress.create({
        enrollmentId: enrollment.id,
        studentId,
        lessonId: lesson.id,
        status: ProgressStatus.NOT_STARTED,
      });
    }

    // Update progress
    if (data.status !== undefined) {
      progress.status = data.status;
      if (data.status === ProgressStatus.IN_PROGRESS && !progress.startedAt) {
        progress.startedAt = new Date();
      }
      if (data.status === ProgressStatus.COMPLETED && !progress.completedAt) {
        progress.completedAt = new Date();
      }
    }

    if (data.watchPercentage !== undefined) {
      progress.watchPercentage = Math.min(100, Math.max(0, data.watchPercentage));
    }

    if (data.watchDurationSeconds !== undefined) {
      progress.watchDurationSeconds = data.watchDurationSeconds;
    }

    progress.lastAccessedAt = new Date();
    const saved = await this.lessonProgress.save(progress);

    // Update enrollment progress
    await this.updateEnrollmentProgress(enrollment.id, lesson.section.courseId);

    return saved;
  }

  /**
   * Get next and previous lessons
   */
  async getNavigationLessons(
    lessonId: string,
    studentId: string,
  ): Promise<{
    previous: { id: string; title: string } | null;
    next: { id: string; title: string } | null;
  }> {
    const lesson = await this.lessons.findOne({
      where: { id: lessonId, deletedAt: IsNull() },
      relations: ['section', 'section.course'],
    });

    if (!lesson) {
      throw new NotFoundException(`Lesson with ID ${lessonId} not found`);
    }

    // Verify enrollment
    const enrollment = await this.enrollments.findOne({
      where: {
        courseId: lesson.section.courseId,
        studentId,
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]),
        deletedAt: IsNull(),
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        'You are not enrolled in this course or enrollment is not active',
      );
    }

    // Get all sections and lessons
    const sections = await this.sections.find({
      where: {
        courseId: lesson.section.courseId,
        isPublished: true,
        deletedAt: IsNull(),
      },
      relations: ['lessons'],
      order: { order: 'ASC' },
    });

    // Flatten all lessons with their section order
    const allLessons: Array<{
      id: string;
      title: string;
      sectionOrder: number;
      order: number;
    }> = [];

    for (const section of sections) {
      const sectionLessons = (section.lessons || [])
        .filter((l) => l.isPublished && !l.deletedAt)
        .sort((a, b) => a.order - b.order);

      for (const l of sectionLessons) {
        allLessons.push({
          id: l.id,
          title: l.title,
          sectionOrder: section.order,
          order: l.order,
        });
      }
    }

    // Sort by section order, then lesson order
    allLessons.sort((a, b) => {
      if (a.sectionOrder !== b.sectionOrder) {
        return a.sectionOrder - b.sectionOrder;
      }
      return a.order - b.order;
    });

    const currentIndex = allLessons.findIndex((l) => l.id === lessonId);

    if (currentIndex === -1) {
      return { previous: null, next: null };
    }

    return {
      previous:
        currentIndex > 0
          ? {
              id: allLessons[currentIndex - 1].id,
              title: allLessons[currentIndex - 1].title,
            }
          : null,
      next:
        currentIndex < allLessons.length - 1
          ? {
              id: allLessons[currentIndex + 1].id,
              title: allLessons[currentIndex + 1].title,
            }
          : null,
    };
  }

  /**
   * Update enrollment progress based on lesson completions
   */
  private async updateEnrollmentProgress(
    enrollmentId: string,
    courseId: string,
  ): Promise<void> {
    const enrollment = await this.enrollments.findOne({
      where: { id: enrollmentId },
    });

    if (!enrollment) {
      return;
    }

    // Get all lessons in the course
    const sections = await this.sections.find({
      where: {
        courseId,
        isPublished: true,
        deletedAt: IsNull(),
      },
      relations: ['lessons'],
    });

    const totalLessons = sections.reduce(
      (sum, section) =>
        sum +
        (section.lessons || []).filter(
          (l) => l.isPublished && !l.deletedAt,
        ).length,
      0,
    );

    if (totalLessons === 0) {
      return;
    }

    // Get completed lessons
    const lessonIds = sections.flatMap((section) =>
      (section.lessons || [])
        .filter((l) => l.isPublished && !l.deletedAt)
        .map((l) => l.id),
    );

    const completedCount = await this.lessonProgress.count({
      where: {
        enrollmentId,
        lessonId: In(lessonIds),
        status: ProgressStatus.COMPLETED,
      },
    });

    let progress: number;
    let status: EnrollmentStatus;

    if (completedCount < totalLessons) {
      progress = Math.round((completedCount / totalLessons) * 100);
      status =
        enrollment.status === EnrollmentStatus.COMPLETED
          ? EnrollmentStatus.ACTIVE
          : enrollment.status;
    } else {
      // All lessons completed: 100% only if no course quiz or student passed quiz; else 80%
      const courseQuiz = await this.quizService.getByCourseIdForCourseQuiz(courseId);
      if (!courseQuiz) {
        progress = 100;
        status = EnrollmentStatus.COMPLETED;
      } else {
        const passed = await this.quizService.hasPassingCourseQuizAttempt(
          enrollment.studentId,
          courseId,
        );
        if (passed) {
          progress = 100;
          status = EnrollmentStatus.COMPLETED;
        } else {
          progress = 80;
          status = EnrollmentStatus.ACTIVE;
        }
      }
    }

    await this.enrollmentService.update(enrollmentId, {
      progress,
      status,
    });
  }
}
