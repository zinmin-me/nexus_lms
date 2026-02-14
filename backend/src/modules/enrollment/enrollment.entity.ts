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
import { User } from '../user/user.entity';
import { Course } from '../course/course.entity';

export enum EnrollmentStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

@Entity({ name: 'enrollments' })
@Index(['studentId'])
@Index(['courseId'])
@Index(['status'])
@Index(['studentId', 'courseId'], { unique: true }) // Unique constraint per student-course
@Index(['deletedAt'])
@Index(['studentId', 'status']) // Composite index for student's active courses
export class Enrollment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, (user) => user.enrollments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => Course, (course) => course.enrollments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'courseId' })
  course!: Course;

  @Column({
    type: 'enum',
    enum: EnrollmentStatus,
    default: EnrollmentStatus.ACTIVE,
  })
  status!: EnrollmentStatus;

  @Column({ type: 'timestamp', nullable: true })
  completedAt?: Date;

  @Column({ type: 'int', default: 0 })
  progress!: number; // Progress percentage (0-100)

  @Column({ type: 'timestamp', nullable: true })
  lastAccessedAt?: Date;

  @Column({ length: 50, default: 'wallet' })
  paymentMethod!: string; // 'wallet', 'manual_payment', 'stripe', etc.

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  paidAmount?: number; // Amount paid for this enrollment

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
