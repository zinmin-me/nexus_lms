import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, DataSource, In } from 'typeorm';
import { Section } from './section.entity';
import { Course } from '../course/course.entity';
import { Lesson } from '../lesson/lesson.entity';
import { UserRole } from '../user/user.entity';
import { LessonProgress, ProgressStatus } from '../student/lesson-progress.entity';
import { sanitizeHtml } from '../../utils/sanitize';

@Injectable()
export class SectionService {
  constructor(
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    private readonly dataSource: DataSource,
  ) { }

  async findAll(courseId?: string, includeLessons = false): Promise<Section[]> {
    const where: { deletedAt: any; courseId?: string } = {
      deletedAt: IsNull(),
    };
    if (courseId) {
      where.courseId = courseId;
    }
    const relations = ['course'];
    if (includeLessons) {
      relations.push('lessons');
    }
    return this.sections.find({
      where,
      order: { order: 'ASC', createdAt: 'DESC' },
      relations,
    });
  }

  async findById(id: string, includeLessons = false): Promise<Section | null> {
    const relations = ['course'];
    if (includeLessons) {
      relations.push('lessons');
    }
    return this.sections.findOne({
      where: { id },
      relations,
    });
  }

  async validateSectionExists(id: string): Promise<void> {
    const section = await this.findById(id);
    if (!section) {
      throw new NotFoundException(`Section with ID ${id} not found`);
    }
  }

  /**
   * Verify instructor owns the course or user is admin
   */
  async verifyCourseAccess(
    courseId: string,
    userId: string,
    userRole: UserRole,
  ): Promise<Course> {
    const course = await this.courses.findOne({
      where: { id: courseId, deletedAt: IsNull() },
    });
    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }
    // Admin or Super Admin can access any course, or instructor must own the course
    if (
      userRole !== UserRole.ADMIN &&
      userRole !== UserRole.SUPER_ADMIN &&
      (userId && course.instructorId !== userId)
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage this course',
      );
    }
    return course;
  }

  async create(
    title: string,
    courseId: string,
    userId: string,
    userRole: UserRole,
    description?: string,
    order?: number,
    isPublished = false,
    isLocked = false,
    unlockAt?: Date,
  ): Promise<Section> {
    // Verify access
    await this.verifyCourseAccess(courseId, userId, userRole);

    // If order not provided, get the next order number
    let sectionOrder = order;
    if (sectionOrder === undefined) {
      const lastSection = await this.sections.findOne({
        where: { courseId, deletedAt: IsNull() },
        order: { order: 'DESC' },
      });
      sectionOrder = lastSection ? lastSection.order + 1 : 1;
    }

    const section = this.sections.create({
      title,
      courseId,
      description: description ? sanitizeHtml(description) : undefined,
      order: sectionOrder,
      isPublished,
      isLocked,
      unlockAt,
    });
    return this.sections.save(section);
  }

  async update(
    id: string,
    userId: string,
    userRole: UserRole,
    data: {
      title?: string;
      description?: string;
      order?: number;
      isPublished?: boolean;
      isLocked?: boolean;
      unlockAt?: Date | null;
    },
  ): Promise<Section> {
    const section = await this.findById(id, true);
    if (!section || section.deletedAt) {
      throw new NotFoundException(`Section with ID ${id} not found`);
    }

    // Verify access
    await this.verifyCourseAccess(section.courseId, userId, userRole);

    if (data.title !== undefined) {
      section.title = data.title;
    }
    if (data.description !== undefined) {
      section.description = data.description ? sanitizeHtml(data.description) : undefined;
    }
    if (data.order !== undefined) {
      section.order = data.order;
    }
    if (data.isPublished !== undefined) {
      // Validate: Section must have at least 1 lesson to be published
      if (data.isPublished === true) {
        const lessonCount = await this.lessons.count({
          where: {
            sectionId: section.id,
            deletedAt: IsNull(),
          },
        });
        if (lessonCount === 0) {
          throw new BadRequestException(
            'Cannot publish section: A section must have at least 1 lesson to be published',
          );
        }
      }
      section.isPublished = data.isPublished;
    }
    if (data.isLocked !== undefined) {
      section.isLocked = data.isLocked;
    }
    if (data.unlockAt !== undefined) {
      section.unlockAt = data.unlockAt ?? undefined;
    }

    const saved = await this.sections.save(section);
    // Reload with lessons to ensure we have the latest data
    const reloaded = await this.findById(saved.id, true);
    return reloaded || saved;
  }

  /**
   * Reorder sections within a course
   */
  async reorder(
    courseId: string,
    userId: string,
    userRole: UserRole,
    sectionOrders: Array<{ sectionId: string; order: number }>,
  ): Promise<Section[]> {
    // Verify access
    await this.verifyCourseAccess(courseId, userId, userRole);

    // Validate all sections belong to the course
    const sectionIds = sectionOrders.map((so) => so.sectionId);
    const sections = await this.sections.find({
      where: {
        id: In(sectionIds),
        courseId,
        deletedAt: IsNull(),
      },
    });

    if (sections.length !== sectionOrders.length) {
      throw new BadRequestException(
        'Some sections do not belong to this course',
      );
    }

    // Update orders in a transaction
    return this.dataSource.transaction(async (manager) => {
      const updatePromises = sectionOrders.map((so) =>
        manager.update(Section, { id: so.sectionId }, { order: so.order }),
      );
      await Promise.all(updatePromises);

      // Return updated sections
      return manager.find(Section, {
        where: { courseId, deletedAt: IsNull() },
        order: { order: 'ASC' },
      });
    });
  }

  async softDelete(id: string, userId: string, userRole: UserRole): Promise<void> {
    const section = await this.findById(id);
    if (!section || section.deletedAt) {
      throw new NotFoundException(`Section with ID ${id} not found`);
    }

    // Verify access
    await this.verifyCourseAccess(section.courseId, userId, userRole);

    // Check if section has active lessons
    const activeLessons = await this.lessons.count({
      where: { sectionId: id, deletedAt: IsNull() },
    });

    if (activeLessons > 0) {
      throw new BadRequestException(
        'Cannot delete section with active lessons. Please delete or move lessons first.',
      );
    }

    await this.sections.softDelete(id);
  }

  /**
   * Get sections for a course (with access control)
   */
  async findForCourse(
    courseId: string,
    userId?: string,
    userRole?: UserRole,
    includeUnpublished = false,
  ): Promise<Section[]> {
    const where: any = {
      courseId,
      deletedAt: IsNull(),
    };

    // Students can only see published sections
    if (!includeUnpublished && userRole === UserRole.STUDENT) {
      where.isPublished = true;
    }

    // Check locked sections for students
    const sections = await this.sections.find({
      where,
      order: { order: 'ASC' },
      relations: ['lessons'],
    });

    // Filter locked sections for students
    if (userRole === UserRole.STUDENT) {
      const now = new Date();
      return sections.filter(
        (section) => !section.isLocked || (section.unlockAt && section.unlockAt <= now),
      );
    }

    return sections;
  }

  /**
   * Calculate section progress for a student
   */
  async calculateProgress(
    sectionId: string,
    enrollmentId: string,
  ): Promise<{
    progress: number;
    completedLessons: number;
    totalLessons: number;
    completedAt?: Date;
  }> {
    const section = await this.sections.findOne({
      where: { id: sectionId, deletedAt: IsNull() },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID ${sectionId} not found`);
    }

    // Get all lessons for this section
    const lessons = await this.lessons.find({
      where: { sectionId, deletedAt: IsNull() },
    });

    const totalLessons = lessons.length;

    if (totalLessons === 0) {
      return {
        progress: 0,
        completedLessons: 0,
        totalLessons: 0,
      };
    }

    // Get lesson progress for this enrollment
    const lessonIds = lessons.map((l) => l.id);
    const completedProgress = await this.dataSource
      .getRepository(LessonProgress)
      .count({
        where: {
          enrollmentId,
          lessonId: In(lessonIds),
          status: ProgressStatus.COMPLETED,
        },
      });

    const progress = Math.round((completedProgress / totalLessons) * 100);
    const isCompleted = progress === 100;

    // Get completion date (latest lesson completion)
    let completedAt: Date | undefined;
    if (isCompleted) {
      const latestCompletion = await this.dataSource
        .getRepository(LessonProgress)
        .findOne({
          where: {
            enrollmentId,
            lessonId: In(lessonIds),
            status: ProgressStatus.COMPLETED,
          },
          order: { completedAt: 'DESC' },
        });
      completedAt = latestCompletion?.completedAt;
    }

    return {
      progress,
      completedLessons: completedProgress,
      totalLessons,
      completedAt,
    };
  }
}
