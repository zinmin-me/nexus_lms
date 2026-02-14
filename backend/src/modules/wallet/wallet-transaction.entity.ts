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

export enum WalletTransactionType {
  CREDIT = 'credit',
  DEBIT = 'debit',
}

export enum WalletTransactionSource {
  MANUAL_PAYMENT = 'manual_payment',
  REFUND = 'refund',
  ADMIN_ADJUSTMENT = 'admin_adjustment',
  COURSE_PURCHASE = 'course_purchase',
}

@Entity({ name: 'wallet_transactions' })
@Index(['userId'])
@Index(['type'])
@Index(['source'])
@Index(['referenceId'])
@Index(['createdAt'])
export class WalletTransaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @Column({
    type: 'enum',
    enum: WalletTransactionType,
  })
  type!: WalletTransactionType;

  @Column({
    type: 'enum',
    enum: WalletTransactionSource,
  })
  source!: WalletTransactionSource;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  balanceBefore!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  balanceAfter!: number;

  @Column({ length: 255, nullable: true })
  referenceId?: string; // e.g., enrollment_id, manual_payment_id

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({
    type: 'enum',
    enum: ['MMK', 'Baht', 'USDT'],
    default: 'USDT',
  })
  currency!: 'MMK' | 'Baht' | 'USDT';

  @CreateDateColumn()
  createdAt!: Date;
}
