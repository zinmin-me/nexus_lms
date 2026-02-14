import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Quiz } from './quiz.entity';
import { QuizOption } from './quiz-option.entity';

export enum QuizQuestionType {
  MCQ = 'mcq',
  TRUE_FALSE = 'true_false',
  SHORT_ANSWER = 'short_answer',
}

@Entity({ name: 'quiz_questions' })
@Index(['quizId'])
export class QuizQuestion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  quizId!: string;

  @ManyToOne(() => Quiz, (quiz) => quiz.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quizId' })
  quiz!: Quiz;

  @Column({
    type: 'enum',
    enum: QuizQuestionType,
  })
  type!: QuizQuestionType;

  @Column({ type: 'text' })
  questionText!: string;

  /** For MCQ/true_false: correct option value; for short_answer: expected answer (for auto-grade or reference). */
  @Column({ type: 'text' })
  correctAnswer!: string;

  @Column({ type: 'int', default: 0 })
  order!: number;

  @OneToMany(() => QuizOption, (opt) => opt.question, { cascade: true })
  options!: QuizOption[];
}
