import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In } from 'typeorm';
import { StudentNote } from './student-note.entity';
import { Lesson } from '../lesson/lesson.entity';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';

@Injectable()
export class StudentNoteService {
  constructor(
    @InjectRepository(StudentNote)
    private readonly notes: Repository<StudentNote>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
  ) {}

  /**
   * Get or create note for a lesson
   */
  async getNote(
    lessonId: string,
    studentId: string,
  ): Promise<StudentNote | null> {
    const note = await this.notes.findOne({
      where: {
        lessonId,
        studentId,
      },
      relations: ['lesson', 'enrollment'],
    });

    return note;
  }

  /**
   * Save or update note for a lesson
   */
  async saveNote(
    lessonId: string,
    studentId: string,
    content: string,
  ): Promise<StudentNote> {
    // Verify enrollment
    const lesson = await this.lessons.findOne({
      where: { id: lessonId, deletedAt: IsNull() },
      relations: ['section', 'section.course'],
    });

    if (!lesson) {
      throw new NotFoundException(`Lesson with ID ${lessonId} not found`);
    }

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

    // Get or create note
    let note = await this.notes.findOne({
      where: {
        lessonId,
        studentId,
      },
    });

    if (note) {
      note.content = content;
      return this.notes.save(note);
    } else {
      note = this.notes.create({
        studentId,
        lessonId,
        enrollmentId: enrollment.id,
        content,
      });
      return this.notes.save(note);
    }
  }

  /**
   * Get all notes for a course
   */
  async getCourseNotes(
    courseId: string,
    studentId: string,
  ): Promise<StudentNote[]> {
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

    return this.notes.find({
      where: {
        enrollmentId: enrollment.id,
        studentId,
      },
      relations: ['lesson'],
      order: {
        updatedAt: 'DESC',
      },
    });
  }

  /**
   * Delete a note
   */
  async deleteNote(noteId: string, studentId: string): Promise<void> {
    const note = await this.notes.findOne({
      where: {
        id: noteId,
        studentId,
      },
    });

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    await this.notes.remove(note);
  }
}
