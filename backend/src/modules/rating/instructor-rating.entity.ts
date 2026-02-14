import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../user/user.entity';

@Entity({ name: 'instructor_ratings' })
@Index(['instructorId'])
@Index(['studentId'])
@Index(['instructorId', 'studentId'], { unique: true }) // One rating per student per instructor
@Index(['isHidden'])
@Index(['createdAt'])
export class InstructorRating {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  instructorId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instructorId' })
  instructor!: User;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'decimal', precision: 3, scale: 2 })
  rating!: number; // 1.0 to 5.0

  @Column({ type: 'text', nullable: true })
  reviewText?: string; // Optional review text (max 500 chars)

  // Category ratings (optional, for detailed feedback)
  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  teachingClarity?: number; // 1.0 to 5.0

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  communication?: number; // 1.0 to 5.0

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  knowledge?: number; // 1.0 to 5.0

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  supportiveness?: number; // 1.0 to 5.0

  @Column({ default: false })
  isHidden!: boolean; // Admin can hide abusive reviews

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  // Helper: Check if rating can be edited (within 24 hours)
  canBeEdited(): boolean {
    const hoursSinceCreation =
      (Date.now() - this.createdAt.getTime()) / (1000 * 60 * 60);
    return hoursSinceCreation < 24;
  }
}
