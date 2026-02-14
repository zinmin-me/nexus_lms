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
import { Bank } from './bank.entity';

export enum ManualPaymentStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

@Entity({ name: 'manual_payments' })
@Index(['studentId'])
@Index(['status'])
@Index(['transactionId'], { unique: true })
@Index(['createdAt'])
@Index(['deletedAt'])
export class ManualPayment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'uuid', nullable: true })
  bankId?: string;

  @ManyToOne(() => Bank, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'bankId' })
  bank?: Bank;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount!: number;

  @Column({
    type: 'enum',
    enum: ['MMK', 'Baht', 'USDT'],
    default: 'USDT',
  })
  currency!: 'MMK' | 'Baht' | 'USDT';

  @Column({ length: 50, nullable: true })
  network?: string; // For USDT: TRC20, ERC20, BEP20, etc.

  @Column({ length: 255, unique: true })
  transactionId!: string; // Bank reference number

  @Column({ length: 500, nullable: true })
  screenshotUrl?: string; // Path to uploaded screenshot

  @Column({ type: 'timestamp' })
  transactionDate!: Date;

  @Column({
    type: 'enum',
    enum: ManualPaymentStatus,
    default: ManualPaymentStatus.PENDING,
  })
  status!: ManualPaymentStatus;

  @Column({ type: 'text', nullable: true })
  rejectionReason?: string;

  @Column({ type: 'uuid', nullable: true })
  reviewedBy?: string; // Admin user ID

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewedBy' })
  reviewer?: User;

  @Column({ type: 'timestamp', nullable: true })
  reviewedAt?: Date;

  @Column({ type: 'text', nullable: true })
  adminNotes?: string; // Internal admin comments

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
