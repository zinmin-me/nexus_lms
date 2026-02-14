import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../user/user.entity';
import { Quiz } from './quiz.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

@Entity({ name: 'quiz_attempts' })
@Index(['quizId'])
@Index(['studentId'])
@Index(['enrollmentId'])
@Index(['quizId', 'studentId']) // One attempt per student per quiz (or allow multiple - we allow multiple for retakes)
export class QuizAttempt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  quizId!: string;

  @ManyToOne(() => Quiz, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quizId' })
  quiz!: Quiz;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'uuid' })
  enrollmentId!: string;

  @ManyToOne(() => Enrollment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  /** JSON: { questionId: selectedAnswer } for MCQ/TF; { questionId: text } for short_answer. */
  @Column({ type: 'jsonb' })
  answers!: Record<string, string>;

  /** Number of questions answered correctly (auto-graded MCQ + true_false). */
  @Column({ type: 'int', default: 0 })
  score!: number;

  /** Total points (e.g. number of auto-gradable questions). Short answers not auto-graded count as 0 for score. */
  @Column({ type: 'int', default: 0 })
  totalQuestions!: number;

  @CreateDateColumn()
  submittedAt!: Date;
}
