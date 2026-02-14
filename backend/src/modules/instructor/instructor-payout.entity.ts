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

export enum PayoutStatus {
    REQUESTED = 'requested',
    APPROVED = 'approved',
    PAID = 'paid',
    REJECTED = 'rejected',
    CANCELLED = 'cancelled',
}

export enum PayoutMethod {
    BANK_TRANSFER = 'bank_transfer',
    PAYPAL = 'paypal',
    STRIPE = 'stripe',
    OTHER = 'other',
}

@Entity({ name: 'instructor_payouts' })
@Index(['instructorId'])
@Index(['status'])
@Index(['createdAt'])
@Index(['deletedAt'])
export class InstructorPayout {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    instructorId!: string;

    @ManyToOne(() => User, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'instructorId' })
    instructor!: User;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    amount!: number; // Requested payout amount

    @Column({
        type: 'enum',
        enum: PayoutStatus,
        default: PayoutStatus.REQUESTED,
    })
    status!: PayoutStatus;

    @Column({
        type: 'enum',
        enum: PayoutMethod,
        nullable: true,
    })
    paymentMethod?: PayoutMethod;

    @Column({ length: 500, nullable: true })
    paymentReference?: string; // Bank reference, transaction ID, etc.

    @Column({ type: 'text', nullable: true })
    notes?: string; // Admin notes

    @Column({ type: 'text', nullable: true })
    rejectionReason?: string; // If rejected

    @Column({ type: 'uuid', nullable: true })
    processedBy?: string; // Admin user ID who processed the payout

    @ManyToOne(() => User, { nullable: true })
    @JoinColumn({ name: 'processedBy' })
    processor?: User;

    @Column({ type: 'timestamp', nullable: true })
    requestedAt?: Date;

    @Column({ type: 'timestamp', nullable: true })
    approvedAt?: Date;

    @Column({ type: 'timestamp', nullable: true })
    paidAt?: Date;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn()
    deletedAt?: Date;
}
