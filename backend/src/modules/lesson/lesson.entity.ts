import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Section } from '../section/section.entity';

export enum LessonType {
  VIDEO = 'video',
  TEXT = 'text',
  QUIZ = 'quiz',
  ASSIGNMENT = 'assignment',
}

@Entity({ name: 'lessons' })
@Index(['sectionId'])
@Index(['order'])
@Index(['sectionId', 'order']) // Composite index for ordering within section
@Index(['deletedAt'])
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({
    type: 'enum',
    enum: LessonType,
    default: LessonType.TEXT,
  })
  type!: LessonType;

  @Column({ type: 'text', nullable: true })
  content?: string; // Rich text or video URL depending on type

  @Column({ type: 'int' })
  order!: number; // Order within the section

  @Column({ type: 'int', nullable: true })
  duration?: number; // Duration in minutes (for video lessons)

  @Column({ type: 'boolean', default: false })
  isPublished!: boolean;

  @Column({ type: 'boolean', default: false })
  isPreview!: boolean; // Free preview lesson

  @Column({ type: 'uuid' })
  sectionId!: string;

  @ManyToOne(() => Section, (section) => section.lessons, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'sectionId' })
  section!: Section;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
