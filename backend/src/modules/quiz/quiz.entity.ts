import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Course } from '../course/course.entity';
import { Lesson } from '../lesson/lesson.entity';
import { QuizQuestion } from './quiz-question.entity';

@Entity({ name: 'quizzes' })
@Index(['courseId'])
@Index(['lessonId'], { unique: true }) // One quiz per lesson (null allowed for course quiz)
export class Quiz {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'courseId' })
  course!: Course;

  @Column({ type: 'uuid', nullable: true })
  lessonId!: string | null; // null = course-level quiz

  @ManyToOne(() => Lesson, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lessonId' })
  lesson!: Lesson | null;

  @Column({ type: 'boolean', default: false })
  isCourseQuiz!: boolean; // true = quiz for whole course (lessonId null)

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => QuizQuestion, (q) => q.quiz, { cascade: true })
  questions!: QuizQuestion[];
}
