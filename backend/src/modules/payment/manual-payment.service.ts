import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { ManualPayment, ManualPaymentStatus } from './manual-payment.entity';
import { User } from '../user/user.entity';
import { Bank } from './bank.entity';
import { WalletService } from '../wallet/wallet.service';
import { WalletTransactionSource } from '../wallet/wallet-transaction.entity';
import { AdminAuditLog, AuditAction } from '../admin/admin-audit-log.entity';
import { NotificationEventService } from '../notification/notification-event.service';

@Injectable()
export class ManualPaymentService {
  constructor(
    @InjectRepository(ManualPayment)
    private readonly payments: Repository<ManualPayment>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Bank)
    private readonly banks: Repository<Bank>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogs: Repository<AdminAuditLog>,
    private readonly walletService: WalletService,
    private readonly notificationEvents: NotificationEventService,
  ) {}

  async createRequest(
    studentId: string,
    data: {
      amount: number;
      currency?: 'MMK' | 'Baht' | 'USDT';
      network?: string;
      transactionId: string;
      bankId: string;
      screenshotUrl?: string;
      transactionDate: Date;
    },
  ): Promise<ManualPayment> {
    // Validate student exists
    const student = await this.users.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException(`Student with ID ${studentId} not found`);
    }

    // Validate bank exists and is active
    const bank = await this.banks.findOne({
      where: { id: data.bankId, deletedAt: IsNull() },
    });
    if (!bank) {
      throw new NotFoundException(`Bank with ID ${data.bankId} not found`);
    }
    if (!bank.isActive) {
      throw new BadRequestException('Selected bank is not active');
    }

    if (data.amount <= 0) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    // Check for duplicate transaction ID
    const existing = await this.payments.findOne({
      where: {
        transactionId: data.transactionId,
        deletedAt: IsNull(),
      },
    });

    if (existing) {
      throw new ConflictException(
        'A payment with this transaction ID already exists',
      );
    }

    const payment = this.payments.create({
      studentId,
      bankId: data.bankId,
      amount: data.amount,
      currency: data.currency || 'USDT',
      network: data.network,
      transactionId: data.transactionId,
      screenshotUrl: data.screenshotUrl,
      transactionDate: data.transactionDate,
      status: ManualPaymentStatus.PENDING,
    });

    const saved = await this.payments.save(payment);

    // Notify admins about new payment request
    this.notificationEvents.onNewPaymentRequest(
      student.fullName || student.email,
      data.amount,
      data.currency || 'USDT',
      saved.id,
    );

    return saved;
  }

  async findAll(filters?: {
    status?: ManualPaymentStatus;
    studentId?: string;
  }): Promise<ManualPayment[]> {
    const queryBuilder = this.payments.createQueryBuilder('payment');

    queryBuilder
      .leftJoinAndSelect('payment.student', 'student')
      .leftJoinAndSelect('payment.bank', 'bank')
      .leftJoinAndSelect('payment.reviewer', 'reviewer')
      .where('payment.deletedAt IS NULL');

    if (filters?.status) {
      queryBuilder.andWhere('payment.status = :status', {
        status: filters.status,
      });
    }

    if (filters?.studentId) {
      queryBuilder.andWhere('payment.studentId = :studentId', {
        studentId: filters.studentId,
      });
    }

    queryBuilder.orderBy('payment.createdAt', 'DESC');

    return queryBuilder.getMany();
  }

  async findOne(id: string): Promise<ManualPayment> {
    const payment = await this.payments.findOne({
      where: { id },
      relations: ['student', 'bank', 'reviewer'],
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return payment;
  }

  async approve(
    paymentId: string,
    adminId: string,
    notes?: string,
  ): Promise<ManualPayment> {
    const payment = await this.findOne(paymentId);

    if (payment.status !== ManualPaymentStatus.PENDING) {
      throw new BadRequestException(
        `Payment is already ${payment.status}. Cannot approve.`,
      );
    }

    // Credit wallet - use currency from payment (default to USDT if not set)
    const currency = (payment.currency === 'MMK' ? 'MMK' : payment.currency === 'Baht' ? 'Baht' : 'USDT') as 'MMK' | 'Baht' | 'USDT';
    await this.walletService.credit(
      payment.studentId,
      payment.amount,
      WalletTransactionSource.MANUAL_PAYMENT,
      currency,
      payment.id,
      `Manual payment approved: ${payment.transactionId}`,
    );

    // Update payment status
    payment.status = ManualPaymentStatus.APPROVED;
    payment.reviewedBy = adminId;
    payment.reviewedAt = new Date();
    payment.adminNotes = notes;

    await this.payments.save(payment);

    // Log audit
    await this.auditLogs.save({
      adminId,
      action: AuditAction.MANUAL_PAYMENT_APPROVED,
      targetUserId: payment.studentId,
      targetEntityId: payment.id,
      description: `Approved manual payment: ${payment.amount} for transaction ${payment.transactionId}`,
      metadata: {
        amount: payment.amount,
        transactionId: payment.transactionId,
        notes,
      },
    });

    // Notify student
    this.notificationEvents.onPaymentApproved(
      payment.studentId,
      Number(payment.amount),
      currency,
      payment.id,
    );

    return payment;
  }

  async reject(
    paymentId: string,
    adminId: string,
    reason: string,
    notes?: string,
  ): Promise<ManualPayment> {
    const payment = await this.findOne(paymentId);

    if (payment.status !== ManualPaymentStatus.PENDING) {
      throw new BadRequestException(
        `Payment is already ${payment.status}. Cannot reject.`,
      );
    }

    // Update payment status
    payment.status = ManualPaymentStatus.REJECTED;
    payment.reviewedBy = adminId;
    payment.reviewedAt = new Date();
    payment.rejectionReason = reason;
    payment.adminNotes = notes;

    await this.payments.save(payment);

    // Log audit
    await this.auditLogs.save({
      adminId,
      action: AuditAction.MANUAL_PAYMENT_REJECTED,
      targetUserId: payment.studentId,
      targetEntityId: payment.id,
      description: `Rejected manual payment: ${payment.amount} for transaction ${payment.transactionId}. Reason: ${reason}`,
      metadata: {
        amount: payment.amount,
        transactionId: payment.transactionId,
        reason,
        notes,
      },
    });

    // Notify student
    this.notificationEvents.onPaymentRejected(
      payment.studentId,
      Number(payment.amount),
      payment.currency || 'USDT',
      reason,
      payment.id,
    );

    return payment;
  }

  async getMyPayments(studentId: string): Promise<ManualPayment[]> {
    return this.findAll({ studentId });
  }
}
