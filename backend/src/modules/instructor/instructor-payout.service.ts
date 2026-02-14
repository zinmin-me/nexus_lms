import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { InstructorPayout, PayoutStatus, PayoutMethod } from './instructor-payout.entity';
import { InstructorEarning, EarningStatus } from './instructor-earning.entity';
import { AdminAuditLog, AuditAction } from '../admin/admin-audit-log.entity';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

@Injectable()
export class InstructorPayoutService {
    constructor(
        @InjectRepository(InstructorPayout)
        private readonly payouts: Repository<InstructorPayout>,
        @InjectRepository(InstructorEarning)
        private readonly earnings: Repository<InstructorEarning>,
        @InjectRepository(AdminAuditLog)
        private readonly auditLogs: Repository<AdminAuditLog>,
        private readonly dataSource: DataSource,
    ) { }

    /**
     * Request a payout (Instructor)
     */
    async requestPayout(
        instructorId: string,
        amount: number,
        currency?: 'MMK' | 'Baht' | 'USDT',
    ): Promise<InstructorPayout> {
        if (amount <= 0) {
            throw new BadRequestException('Payout amount must be greater than 0');
        }

        // If currency is specified, validate against that currency's available balance
        if (currency) {
            const availableByCurrency = await this.getAvailableBalanceByCurrency(instructorId);
            const availableForCurrency = availableByCurrency[currency];

            if (amount > availableForCurrency) {
                throw new BadRequestException(
                    `Insufficient ${currency} balance. Available: ${availableForCurrency.toFixed(currency === 'MMK' ? 0 : 2)} ${currency}`,
                );
            }
        } else {
            // Get available balance (pending earnings that are available)
            const availableBalance = await this.getAvailableBalance(instructorId);

            if (amount > availableBalance) {
                throw new BadRequestException(
                    `Insufficient balance. Available: $${availableBalance.toFixed(2)}`,
                );
            }
        }

        // Check for existing pending/approved payout
        const existingPayout = await this.payouts.findOne({
            where: {
                instructorId,
                status: PayoutStatus.REQUESTED,
                deletedAt: IsNull(),
            },
        });

        if (existingPayout) {
            throw new BadRequestException(
                'You already have a pending payout request',
            );
        }

        return this.dataSource.transaction(async (manager) => {
            const payout = manager.create(InstructorPayout, {
                instructorId,
                amount,
                status: PayoutStatus.REQUESTED,
                requestedAt: new Date(),
            });

            const saved = await manager.save(InstructorPayout, payout);

            // If currency is specified, link earnings of that currency to this payout
            if (currency) {
                const now = new Date();
                const availableEarnings = await manager.find(InstructorEarning, {
                    where: {
                        instructorId,
                        status: EarningStatus.PENDING,
                        payoutId: IsNull(),
                    },
                    relations: ['course', 'enrollment'],
                    order: { createdAt: 'ASC' }, // Link oldest earnings first
                });

                const detectCurrency = (e: InstructorEarning): 'MMK' | 'Baht' | 'USDT' => {
                    const course = (e as any).course as Course | undefined;
                    const enrollment = (e as any).enrollment as Enrollment | undefined;

                    const paidAmount = enrollment?.paidAmount
                        ? Number(enrollment.paidAmount)
                        : undefined;

                    if (course && paidAmount !== undefined) {
                        if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
                            return 'MMK';
                        }
                        if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
                            return 'Baht';
                        }
                        if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
                            return 'USDT';
                        }
                    }

                    if (course) {
                        const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
                        if (course.priceMMK) candidates.push('MMK');
                        if (course.priceBaht) candidates.push('Baht');
                        if (course.priceUSDT) candidates.push('USDT');
                        if (candidates.length === 1) {
                            return candidates[0];
                        }
                    }

                    return 'USDT';
                };

                let remainingAmount = amount;
                for (const earning of availableEarnings) {
                    if (remainingAmount <= 0) break;
                    if (earning.availableAt && earning.availableAt > now) continue;

                    const earningCurrency = detectCurrency(earning);
                    if (earningCurrency === currency) {
                        const earningAmount = Number(earning.instructorEarning);
                        // Link the earning if it contributes to the payout amount
                        // We link full earnings, so if the last earning is larger than remaining, we still link it
                        earning.payoutId = saved.id;
                        await manager.save(InstructorEarning, earning);
                        remainingAmount -= earningAmount;
                        if (remainingAmount <= 0) break;
                    }
                }
            }

            // Log audit
            await manager.save(AdminAuditLog, {
                adminId: instructorId, // Instructor requesting
                action: AuditAction.PAYOUT_REQUESTED,
                targetUserId: instructorId,
                description: `Payout request: ${currency ? `${amount.toFixed(currency === 'MMK' ? 0 : 2)} ${currency}` : `$${amount.toFixed(2)}`}`,
                metadata: { payoutId: saved.id, amount, currency },
            });

            return saved;
        });
    }

    /**
     * Get available balance for payout
     */
    async getAvailableBalance(instructorId: string): Promise<number> {
        const now = new Date();
        const availableEarnings = await this.earnings.find({
            where: {
                instructorId,
                status: EarningStatus.PENDING,
                payoutId: IsNull(),
            },
        });

        return availableEarnings
            .filter((e) => {
                if (!e.availableAt) return true;
                return e.availableAt <= now;
            })
            .reduce((sum, e) => sum + Number(e.instructorEarning), 0);
    }

    /**
     * Get available balance by currency for payout
     */
    async getAvailableBalanceByCurrency(instructorId: string): Promise<Record<'MMK' | 'Baht' | 'USDT', number>> {
        const now = new Date();
        const availableEarnings = await this.earnings.find({
            where: {
                instructorId,
                status: EarningStatus.PENDING,
                payoutId: IsNull(),
            },
            relations: ['course', 'enrollment'],
        });

        const breakdown = { MMK: 0, Baht: 0, USDT: 0 };

        const detectCurrency = (e: InstructorEarning): 'MMK' | 'Baht' | 'USDT' => {
            const course = (e as any).course as Course | undefined;
            const enrollment = (e as any).enrollment as Enrollment | undefined;

            const paidAmount = enrollment?.paidAmount
                ? Number(enrollment.paidAmount)
                : undefined;

            if (course && paidAmount !== undefined) {
                if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
                    return 'MMK';
                }
                if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
                    return 'Baht';
                }
                if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
                    return 'USDT';
                }
            }

            if (course) {
                const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
                if (course.priceMMK) candidates.push('MMK');
                if (course.priceBaht) candidates.push('Baht');
                if (course.priceUSDT) candidates.push('USDT');
                if (candidates.length === 1) {
                    return candidates[0];
                }
            }

            return 'USDT';
        };

        for (const earning of availableEarnings) {
            if (!earning.availableAt || earning.availableAt <= now) {
                const currency = detectCurrency(earning);
                breakdown[currency] += Number(earning.instructorEarning);
            }
        }

        return breakdown;
    }

    /**
     * Get all payouts for an instructor
     */
    async getInstructorPayouts(instructorId: string): Promise<InstructorPayout[]> {
        return this.payouts.find({
            where: { instructorId, deletedAt: IsNull() },
            relations: ['processor'],
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Calculate currency breakdown for a payout based on linked earnings
     */
    async getPayoutCurrencyBreakdown(payoutId: string): Promise<Record<'MMK' | 'Baht' | 'USDT', number>> {
        const earnings = await this.earnings.find({
            where: { payoutId },
            relations: ['course', 'enrollment'],
        });

        const breakdown = { MMK: 0, Baht: 0, USDT: 0 };

        const detectCurrency = (e: InstructorEarning): 'MMK' | 'Baht' | 'USDT' => {
            const course = (e as any).course as Course | undefined;
            const enrollment = (e as any).enrollment as Enrollment | undefined;

            const paidAmount = enrollment?.paidAmount
                ? Number(enrollment.paidAmount)
                : undefined;

            if (course && paidAmount !== undefined) {
                if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
                    return 'MMK';
                }
                if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
                    return 'Baht';
                }
                if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
                    return 'USDT';
                }
            }

            if (course) {
                const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
                if (course.priceMMK) candidates.push('MMK');
                if (course.priceBaht) candidates.push('Baht');
                if (course.priceUSDT) candidates.push('USDT');
                if (candidates.length === 1) {
                    return candidates[0];
                }
            }

            return 'USDT';
        };

        for (const earning of earnings) {
            const currency = detectCurrency(earning);
            breakdown[currency] += Number(earning.instructorEarning);
        }

        return breakdown;
    }

    /**
     * Get all payouts (Admin)
     */
    async getAllPayouts(filters?: {
        status?: PayoutStatus;
        instructorId?: string;
    }): Promise<InstructorPayout[]> {
        const queryBuilder = this.payouts.createQueryBuilder('payout');

        queryBuilder
            .leftJoinAndSelect('payout.instructor', 'instructor')
            .leftJoinAndSelect('payout.processor', 'processor')
            .where('payout.deletedAt IS NULL');

        if (filters?.status) {
            queryBuilder.andWhere('payout.status = :status', { status: filters.status });
        }

        if (filters?.instructorId) {
            queryBuilder.andWhere('payout.instructorId = :instructorId', {
                instructorId: filters.instructorId,
            });
        }

        queryBuilder.orderBy('payout.createdAt', 'DESC');

        return queryBuilder.getMany();
    }

    /**
     * Approve a payout (Admin)
     */
    async approvePayout(
        payoutId: string,
        adminId: string,
    ): Promise<InstructorPayout> {
        return this.dataSource.transaction(async (manager) => {
            const payout = await manager.findOne(InstructorPayout, {
                where: { id: payoutId },
                lock: { mode: 'pessimistic_write' },
            });

            if (!payout) {
                throw new NotFoundException(`Payout ${payoutId} not found`);
            }

            if (payout.status !== PayoutStatus.REQUESTED) {
                throw new BadRequestException(
                    `Payout is already ${payout.status}. Only requested payouts can be approved.`,
                );
            }

            // Find available earnings within transaction
            const now = new Date();
            const earningsToPay = await manager.find(InstructorEarning, {
                where: {
                    instructorId: payout.instructorId,
                    status: EarningStatus.PENDING,
                    payoutId: IsNull(),
                },
                order: { createdAt: 'ASC' },
            });

            // Filter by availableAt (if set, must be <= now)
            const availableEarnings = earningsToPay.filter((e) => {
                if (!e.availableAt) return true;
                return e.availableAt <= now;
            });

            // Calculate available balance
            const availableBalance = availableEarnings.reduce(
                (sum, e) => sum + Number(e.instructorEarning),
                0,
            );

            if (Number(payout.amount) > availableBalance) {
                throw new BadRequestException(
                    `Insufficient balance. Available: $${availableBalance.toFixed(2)}`,
                );
            }

            let remainingAmount = Number(payout.amount);
            const earningsToUpdate: InstructorEarning[] = [];

            for (const earning of availableEarnings) {
                if (remainingAmount <= 0) break;

                const earningAmount = Number(earning.instructorEarning);
                if (earningAmount <= remainingAmount) {
                    earningsToUpdate.push(earning);
                    remainingAmount -= earningAmount;
                }
            }

            if (remainingAmount > 0.01) {
                throw new BadRequestException(
                    'Cannot fully cover payout amount with available earnings',
                );
            }

            // Update earnings
            for (const earning of earningsToUpdate) {
                earning.status = EarningStatus.PAID;
                earning.paidAt = new Date();
                earning.payoutId = payout.id;
                await manager.save(InstructorEarning, earning);
            }

            payout.status = PayoutStatus.APPROVED;
            payout.approvedAt = new Date();
            payout.processedBy = adminId;

            const saved = await manager.save(InstructorPayout, payout);

            // Log audit
            await manager.save(AdminAuditLog, {
                adminId,
                action: AuditAction.PAYOUT_APPROVED,
                targetUserId: payout.instructorId,
                description: `Payout approved: $${Number(payout.amount).toFixed(2)}`,
                metadata: {
                    payoutId: saved.id,
                    amount: Number(payout.amount),
                    earningsCount: earningsToUpdate.length,
                },
            });

            return saved;
        });
    }

    /**
     * Mark payout as paid (Admin)
     */
    async markAsPaid(
        payoutId: string,
        adminId: string,
        paymentMethod: PayoutMethod,
        paymentReference: string,
        notes?: string,
    ): Promise<InstructorPayout> {
        const payout = await this.payouts.findOne({ where: { id: payoutId } });

        if (!payout) {
            throw new NotFoundException(`Payout ${payoutId} not found`);
        }

        if (payout.status !== PayoutStatus.APPROVED) {
            throw new BadRequestException(
                `Payout must be approved before marking as paid. Current status: ${payout.status}`,
            );
        }

        payout.status = PayoutStatus.PAID;
        payout.paidAt = new Date();
        payout.paymentMethod = paymentMethod;
        payout.paymentReference = paymentReference;
        payout.notes = notes;
        payout.processedBy = adminId;

        const saved = await this.payouts.save(payout);

        // Log audit
        await this.auditLogs.save({
            adminId,
            action: AuditAction.PAYOUT_PAID,
            targetUserId: payout.instructorId,
            description: `Payout marked as paid: $${Number(payout.amount).toFixed(2)}`,
            metadata: {
                payoutId: saved.id,
                amount: payout.amount,
                paymentMethod,
                paymentReference,
            },
        });

        return saved;
    }

    /**
     * Reject a payout (Admin)
     */
    async rejectPayout(
        payoutId: string,
        adminId: string,
        reason: string,
    ): Promise<InstructorPayout> {
        const payout = await this.payouts.findOne({ where: { id: payoutId } });

        if (!payout) {
            throw new NotFoundException(`Payout ${payoutId} not found`);
        }

        if (payout.status !== PayoutStatus.REQUESTED) {
            throw new BadRequestException(
                `Only requested payouts can be rejected. Current status: ${payout.status}`,
            );
        }

        payout.status = PayoutStatus.REJECTED;
        payout.rejectionReason = reason;
        payout.processedBy = adminId;

        const saved = await this.payouts.save(payout);

        // Log audit
        await this.auditLogs.save({
            adminId,
            action: AuditAction.PAYOUT_REJECTED,
            targetUserId: payout.instructorId,
            description: `Payout rejected: $${Number(payout.amount).toFixed(2)}. Reason: ${reason}`,
            metadata: {
                payoutId: saved.id,
                amount: payout.amount,
                reason,
            },
        });

        return saved;
    }

    /**
     * Get payout by ID
     */
    async getPayoutById(payoutId: string): Promise<InstructorPayout> {
        const payout = await this.payouts.findOne({
            where: { id: payoutId },
            relations: ['instructor', 'processor'],
        });

        if (!payout) {
            throw new NotFoundException(`Payout ${payoutId} not found`);
        }

        return payout;
    }
}
