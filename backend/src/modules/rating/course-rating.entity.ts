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
import { Course } from '../course/course.entity';
import { User } from '../user/user.entity';

@Entity({ name: 'course_ratings' })
@Index(['courseId'])
@Index(['studentId'])
@Index(['courseId', 'studentId'], { unique: true }) // One rating per student per course
@Index(['isHidden'])
@Index(['createdAt'])
export class CourseRating {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'courseId' })
  course!: Course;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'decimal', precision: 3, scale: 2 })
  rating!: number; // 1.0 to 5.0 (supports half-stars: 1.0, 1.5, 2.0, etc.)

  @Column({ type: 'text', nullable: true })
  reviewText?: string; // Optional review text (max 500 chars)

  // Category ratings (optional, for detailed feedback)
  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  contentQuality?: number; // 1.0 to 5.0

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  clarity?: number; // 1.0 to 5.0

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  practicalValue?: number; // 1.0 to 5.0

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  overallSatisfaction?: number; // 1.0 to 5.0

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
