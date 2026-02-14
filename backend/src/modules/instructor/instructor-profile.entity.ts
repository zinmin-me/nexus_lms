import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../user/user.entity';

export enum InstructorStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  SUSPENDED = 'suspended',
}

export enum PayoutMethod {
  STRIPE = 'stripe',
  BANK_TRANSFER = 'bank_transfer',
}

export enum VerificationStatus {
  PENDING = 'pending',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

@Entity({ name: 'instructor_profiles' })
@Index(['userId'], { unique: true })
@Index(['profileSlug'], { unique: true })
@Index(['status'])
@Index(['verificationStatus'])
export class InstructorProfile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', unique: true })
  userId!: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  // ========== BASIC IDENTITY ==========
  @Column({ nullable: true })
  displayName?: string; // Public display name

  @Column({ nullable: true })
  profilePhotoUrl?: string;

  @Column({ nullable: true })
  headline?: string; // Professional title

  @Column({ type: 'text', nullable: true })
  shortBio?: string; // Rich text

  @Column({ type: 'text', nullable: true })
  aboutMe?: string; // Long rich text

  @Column({ type: 'simple-array', nullable: true })
  languages?: string[]; // e.g., ['English', 'Spanish']

  @Column({ nullable: true })
  timezone?: string;

  @Column({ nullable: true })
  location?: string; // Country / City

  @Column({ nullable: true })
  phoneNumber?: string;

  // ========== PROFESSIONAL BACKGROUND ==========
  @Column({ type: 'int', nullable: true })
  yearsOfExperience?: number;

  @Column({ type: 'simple-array', nullable: true })
  skills?: string[]; // Expertise tags

  @Column({ nullable: true })
  industryBackground?: string;

  @Column({ type: 'text', nullable: true })
  education?: string; // Optional

  @Column({ type: 'text', nullable: true })
  certifications?: string; // Optional

  @Column({ nullable: true })
  teachingFocus?: string;

  // ========== PLATFORM & TEACHING STATS ==========
  @Column({
    type: 'enum',
    enum: InstructorStatus,
    default: InstructorStatus.PENDING,
  })
  status!: InstructorStatus;

  @Column({ type: 'timestamp', nullable: true })
  approvedAt?: Date;

  @Column({ type: 'int', default: 0 })
  coursesCreatedCount!: number; // Denormalized

  @Column({ type: 'int', default: 0 })
  studentsTaughtCount!: number; // Denormalized

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  averageRating?: number; // Denormalized

  @Column({ type: 'int', default: 0 })
  totalReviews!: number; // Denormalized

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  averageCompletionRate?: number; // Percentage

  // ========== PUBLIC PROFILE / MARKETING ==========
  @Column({ unique: true, nullable: true })
  profileSlug?: string; // SEO-friendly URL

  @Column({ type: 'text', nullable: true })
  linkedInUrl?: string;

  @Column({ type: 'text', nullable: true })
  twitterUrl?: string;

  @Column({ type: 'text', nullable: true })
  websiteUrl?: string;

  @Column({ nullable: true })
  introVideoUrl?: string;

  @Column({ type: 'simple-array', nullable: true })
  featuredCourseIds?: string[]; // Array of course UUIDs

  @Column({ type: 'text', nullable: true })
  testimonials?: string; // Optional rich text

  // ========== EARNINGS & PAYOUT (PRIVATE) ==========
  @Column({
    type: 'enum',
    enum: PayoutMethod,
    nullable: true,
  })
  payoutMethod?: PayoutMethod;

  @Column({ nullable: true })
  payoutAccountId?: string; // Stripe account ID or bank account reference

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  revenueSharePercentage?: number; // Platform commission percentage

  @Column({ nullable: true })
  payoutCurrency?: string; // e.g., 'USD', 'EUR'

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  totalEarnings!: number; // Denormalized

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  pendingEarnings!: number; // Denormalized

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  paidOutAmount!: number; // Denormalized

  @Column({ type: 'timestamp', nullable: true })
  lastPayoutDate?: Date;

  // ========== LEGAL & VERIFICATION (ADMIN ONLY) ==========
  @Column({ nullable: true })
  legalName?: string;

  @Column({ nullable: true })
  identityDocumentReference?: string; // Reference to uploaded document

  @Column({ type: 'text', nullable: true })
  taxInformation?: string; // Optional

  @Column({ type: 'boolean', default: false })
  agreementSigned!: boolean;

  @Column({ type: 'timestamp', nullable: true })
  agreementSignedAt?: Date;

  @Column({
    type: 'enum',
    enum: VerificationStatus,
    default: VerificationStatus.PENDING,
  })
  verificationStatus!: VerificationStatus;

  // ========== ACCOUNT & SECURITY METADATA ==========
  @Column({ nullable: true })
  accountStatus?: string; // Additional status info

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt?: Date;

  @Column({ type: 'boolean', default: false })
  twoFactorEnabled!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
