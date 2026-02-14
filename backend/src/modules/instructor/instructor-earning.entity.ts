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
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

export enum EarningStatus {
  PENDING = 'pending',
  PAID = 'paid',
  CANCELLED = 'cancelled',
  ADJUSTED = 'adjusted', // Manually adjusted by admin
}

@Entity({ name: 'instructor_earnings' })
@Index(['instructorId'])
@Index(['courseId'])
@Index(['enrollmentId'])
@Index(['status'])
@Index(['createdAt'])
export class InstructorEarning {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  instructorId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instructorId' })
  instructor!: User;

  @Column({ type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'courseId' })
  course!: Course;

  @Column({ type: 'uuid' })
  enrollmentId!: string;

  @ManyToOne(() => Enrollment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  coursePrice!: number; // Original course price

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  platformCommissionPercent!: number; // e.g., 30.00 for 30%

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  platformCommissionAmount!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  instructorEarning!: number; // Amount instructor earns

  @Column({
    type: 'enum',
    enum: EarningStatus,
    default: EarningStatus.PENDING,
  })
  status!: EarningStatus;

  @Column({ type: 'timestamp', nullable: true })
  paidAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  availableAt?: Date; // When earnings become available for payout (hold period support)

  @Column({ type: 'uuid', nullable: true })
  payoutId?: string; // Link to payout if paid via payout

  @Column({ type: 'uuid', nullable: true })
  adjustedBy?: string; // Admin who made adjustment

  @Column({ type: 'text', nullable: true })
  adjustmentReason?: string; // Reason for adjustment

  @CreateDateColumn()
  createdAt!: Date;
}
