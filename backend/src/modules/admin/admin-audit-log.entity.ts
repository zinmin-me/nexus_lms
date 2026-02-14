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

export enum AuditAction {
  MANUAL_PAYMENT_APPROVED = 'manual_payment_approved',
  MANUAL_PAYMENT_REJECTED = 'manual_payment_rejected',
  WALLET_ADJUSTED = 'wallet_adjusted',
  USER_ROLE_CHANGED = 'user_role_changed',
  USER_STATUS_CHANGED = 'user_status_changed',
  COURSE_APPROVED = 'course_approved',
  COURSE_REJECTED = 'course_rejected',
  INSTRUCTOR_EARNING_ADJUSTED = 'instructor_earning_adjusted',
  PAYOUT_REQUESTED = 'payout_requested',
  PAYOUT_APPROVED = 'payout_approved',
  PAYOUT_PAID = 'payout_paid',
  PAYOUT_REJECTED = 'payout_rejected',
  STUDENT_ENROLLED = 'student_enrolled',
  ENROLLMENT_REVOKED = 'enrollment_revoked',
  PASSWORD_RESET = 'password_reset',
  FORCE_LOGOUT = 'force_logout',
  INSTRUCTOR_SUSPENDED = 'instructor_suspended',
  INSTRUCTOR_REACTIVATED = 'instructor_reactivated',
  INSTRUCTOR_COMMISSION_CHANGED = 'instructor_commission_changed',
  SETTINGS_UPDATED = 'settings_updated',
}

@Entity({ name: 'admin_audit_logs' })
@Index(['adminId'])
@Index(['action'])
@Index(['targetUserId'])
@Index(['createdAt'])
export class AdminAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  adminId!: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'adminId' })
  admin!: User;

  @Column({
    type: 'enum',
    enum: AuditAction,
  })
  action!: AuditAction;

  @Column({ type: 'uuid', nullable: true })
  targetUserId?: string; // User affected by the action

  @Column({ type: 'uuid', nullable: true })
  targetEntityId?: string; // ID of the entity (payment, course, etc.)

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown>; // Additional context data

  @CreateDateColumn()
  createdAt!: Date;
}
