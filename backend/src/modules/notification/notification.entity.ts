import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User, UserRole } from '../user/user.entity';

/**
 * Enum for notification event types.
 * Each value maps to a specific trigger in the LMS.
 */
export enum NotificationType {
  // ── Student-facing ────────────────────────────────────────
  ENROLLMENT_SUCCESS = 'enrollment_success',
  PAYMENT_APPROVED = 'payment_approved',
  PAYMENT_REJECTED = 'payment_rejected',
  COURSE_COMPLETED = 'course_completed',

  // ── Instructor-facing ────────────────────────────────────
  NEW_ENROLLMENT = 'new_enrollment',
  NEW_REVIEW = 'new_review',
  COURSE_APPROVED = 'course_approved',
  COURSE_REJECTED = 'course_rejected',
  PAYOUT_PROCESSED = 'payout_processed',
  PAYOUT_REJECTED = 'payout_rejected',

  // ── Admin-facing ─────────────────────────────────────────
  NEW_PAYMENT_REQUEST = 'new_payment_request',
  NEW_PUBLISH_REQUEST = 'new_publish_request',
  NEW_PAYOUT_REQUEST = 'new_payout_request',
  NEW_USER_REGISTERED = 'new_user_registered',

  // ── General ──────────────────────────────────────────────
  SYSTEM = 'system',
}

@Entity({ name: 'notifications' })
@Index(['userId', 'isRead'])
@Index(['userId', 'createdAt'])
@Index(['userId'])
@Index(['role'])
@Index(['type'])
@Index(['isRead'])
@Index(['createdAt'])
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @Column({
    type: 'enum',
    enum: UserRole,
  })
  role!: UserRole;

  @Column({
    type: 'enum',
    enum: NotificationType,
  })
  type!: NotificationType;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ type: 'text' })
  message!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  link?: string;

  @Column({ type: 'boolean', default: false })
  isRead!: boolean;

  @Column({ type: 'uuid', nullable: true })
  relatedEntityId?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
