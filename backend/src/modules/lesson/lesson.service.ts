import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lesson, LessonType } from './lesson.entity';
import { Section } from '../section/section.entity';
import { Course } from '../course/course.entity';
import { User, UserRole } from '../user/user.entity';
import { sanitizeHtml } from '../../utils/sanitize';

@Injectable()
export class LessonService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
  ) {}

  async findAll(filters?: {
    sectionId?: string;
    courseId?: string;
  }): Promise<Lesson[]> {
    const qb = this.lessons
      .createQueryBuilder('lesson')
      .leftJoinAndSelect('lesson.section', 'section');

    if (filters?.sectionId) {
      qb.where('lesson.sectionId = :sectionId', {
        sectionId: filters.sectionId,
      });
    }

    if (filters?.courseId) {
      qb.andWhere('section.courseId = :courseId', {
        courseId: filters.courseId,
      });
    }

    qb.orderBy('lesson.order', 'ASC');
    return qb.getMany();
  }

  async findOne(id: string): Promise<Lesson> {
    const lesson = await this.lessons.findOne({
      where: { id },
      relations: ['section', 'section.course'],
    });
    if (!lesson) {
      throw new NotFoundException(`Lesson with ID ${id} not found`);
    }
    return lesson;
  }

  async create(
    data: {
      title: string;
      description?: string;
      type?: LessonType;
      content?: string;
      order: number;
      duration?: number;
      sectionId: string;
      isPublished?: boolean;
      isPreview?: boolean;
    },
    user: User,
  ): Promise<Lesson> {
    this.ensureInstructorOrAdmin(user);

    const section = await this.sections.findOne({
      where: { id: data.sectionId },
      relations: ['course'],
    });
    if (!section) {
      throw new NotFoundException(
        `Section with ID ${data.sectionId} not found`,
      );
    }

    // Verify instructor owns the course (unless admin)
    if (user.role !== UserRole.ADMIN && section.course.instructorId !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to create lessons in this section',
      );
    }

    const lesson = this.lessons.create({
      ...data,
      type: data.type ?? LessonType.TEXT,
      // Sanitize content for text/quiz/assignment types, but not for video (URL)
      content:
        data.content && data.type !== LessonType.VIDEO
          ? sanitizeHtml(data.content)
          : data.content,
    });
    const saved = await this.lessons.save(lesson);
    return this.findOne(saved.id);
  }

  async update(
    id: string,
    data: Partial<{
      title: string;
      description?: string;
      type: LessonType;
      content?: string;
      order: number;
      duration?: number;
      isPublished?: boolean;
      isPreview?: boolean;
    }>,
    user: User,
  ): Promise<Lesson> {
    this.ensureInstructorOrAdmin(user);
    const lesson = await this.findOne(id);

    // Verify instructor owns the course (unless admin)
    if (user.role !== UserRole.ADMIN) {
      const section = await this.sections.findOne({
        where: { id: lesson.sectionId },
        relations: ['course'],
      });
      if (!section || section.course.instructorId !== user.id) {
        throw new ForbiddenException(
          'You do not have permission to update this lesson',
        );
      }
    }

    // Sanitize content for text/quiz/assignment types, but not for video (URL)
    if (data.content !== undefined && lesson.type !== LessonType.VIDEO) {
      data.content = sanitizeHtml(data.content);
    }
    Object.assign(lesson, data);
    const saved = await this.lessons.save(lesson);
    return this.findOne(saved.id);
  }

  async delete(id: string, user: User): Promise<void> {
    this.ensureInstructorOrAdmin(user);
    const lesson = await this.findOne(id);

    // Verify instructor owns the course (unless admin)
    if (user.role !== UserRole.ADMIN) {
      const section = await this.sections.findOne({
        where: { id: lesson.sectionId },
        relations: ['course'],
      });
      if (!section || section.course.instructorId !== user.id) {
        throw new ForbiddenException(
          'You do not have permission to delete this lesson',
        );
      }
    }

    await this.lessons.softRemove(lesson);
  }

  async findSectionsByCourse(courseId: string): Promise<Section[]> {
    return this.sections.find({
      where: { courseId },
      order: { order: 'ASC' },
    });
  }

  private ensureInstructorOrAdmin(user: User): void {
    if (user.role !== UserRole.INSTRUCTOR && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only instructors can manage lessons');
    }
  }
}
