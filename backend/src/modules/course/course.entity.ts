import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../user/user.entity';
import { Category } from '../category/category.entity';
import { Section } from '../section/section.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

export enum CourseStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

@Entity({ name: 'courses' })
@Index(['slug'], { unique: true })
@Index(['status'])
@Index(['instructorId'])
@Index(['categoryId'])
@Index(['deletedAt'])
@Index(['status', 'deletedAt']) // Composite index for common query pattern
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  title!: string;

  @Column({ unique: true })
  slug!: string;

  @Column({ type: 'text' })
  description!: string; // Rich text content support

  @Column({ type: 'text', nullable: true })
  shortDescription?: string;

  @Column({ type: 'boolean', default: false })
  aiGenerated!: boolean; // Flag to mark AI-generated content

  @Column({
    type: 'enum',
    enum: CourseStatus,
    default: CourseStatus.DRAFT,
  })
  status!: CourseStatus;

  @Column({ type: 'boolean', default: false })
  featured!: boolean;

  @Column({ nullable: true })
  thumbnailUrl?: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  priceMMK?: number; // Price in Myanmar Kyat

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  priceBaht?: number; // Price in Thai Baht

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  priceUSDT?: number; // Price in USDT (Tether)

  // Legacy field - kept for backward compatibility, will be deprecated
  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  price?: number;

  @Column({ type: 'uuid' })
  instructorId!: string;

  @ManyToOne(() => User, (user) => user.courses, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'instructorId' })
  instructor!: User;

  @Column({ type: 'uuid', nullable: true })
  categoryId?: string;

  @ManyToOne(() => Category, (category) => category.courses, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'categoryId' })
  category?: Category;

  @OneToMany(() => Section, (section) => section.course, { cascade: true })
  sections!: Section[];

  @OneToMany(() => Enrollment, (enrollment) => enrollment.course)
  enrollments!: Enrollment[];

  @Column({ type: 'int', default: 0 })
  studentCount!: number; // Denormalized for read performance

  @Column({ type: 'int', default: 0 })
  durationMinutes!: number; // Estimated total duration of the course

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  rating?: number; // Average rating (denormalized)

  @Column({ type: 'int', default: 0 })
  reviewCount!: number; // Denormalized

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
