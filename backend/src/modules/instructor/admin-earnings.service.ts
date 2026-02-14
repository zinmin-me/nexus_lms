import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { InstructorEarning, EarningStatus } from './instructor-earning.entity';
import { InstructorPayout, PayoutStatus } from './instructor-payout.entity';
import { User, UserRole } from '../user/user.entity';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

export interface CurrencyTotals {
    MMK: number;
    Baht: number;
    USDT: number;
}

@Injectable()
export class AdminEarningsService {
    constructor(
        @InjectRepository(InstructorEarning)
        private readonly earnings: Repository<InstructorEarning>,
        @InjectRepository(InstructorPayout)
        private readonly payouts: Repository<InstructorPayout>,
        @InjectRepository(User)
        private readonly users: Repository<User>,
    ) { }

    /**
     * Get global earnings overview
     */
    async getGlobalOverview(): Promise<{
        totalPlatformRevenue: number;
        totalInstructorLiabilities: number;
        paidEarnings: number;
        pendingEarnings: number;
        totalPayouts: number;
        pendingPayouts: number;
        totalPlatformRevenueByCurrency: CurrencyTotals;
        totalInstructorLiabilitiesByCurrency: CurrencyTotals;
        paidEarningsByCurrency: CurrencyTotals;
        pendingEarningsByCurrency: CurrencyTotals;
        totalPayoutsByCurrency: CurrencyTotals;
        pendingPayoutsByCurrency: CurrencyTotals;
    }> {
        const allEarnings = await this.earnings.find({
            relations: ['course', 'enrollment'],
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

        const baseTotals: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
        const totalPlatformRevenueByCurrency = { ...baseTotals };
        const totalInstructorLiabilitiesByCurrency = { ...baseTotals };
        const paidEarningsByCurrency = { ...baseTotals };
        const pendingEarningsByCurrency = { ...baseTotals };

        let totalPlatformRevenue = 0;
        let totalInstructorLiabilities = 0;
        let paidEarnings = 0;
        let pendingEarnings = 0;

        for (const e of allEarnings) {
            const platformAmount = Number(e.platformCommissionAmount);
            const instructorAmount = Number(e.instructorEarning);
            const cur = detectCurrency(e);

            totalPlatformRevenue += platformAmount;
            totalPlatformRevenueByCurrency[cur] += platformAmount;

            totalInstructorLiabilities += instructorAmount;
            totalInstructorLiabilitiesByCurrency[cur] += instructorAmount;

            if (e.status === EarningStatus.PAID) {
                paidEarnings += instructorAmount;
                paidEarningsByCurrency[cur] += instructorAmount;
            }

            if (e.status === EarningStatus.PENDING) {
                pendingEarnings += instructorAmount;
                pendingEarningsByCurrency[cur] += instructorAmount;
            }
        }

        const allPayouts = await this.payouts.find({
            where: { deletedAt: IsNull() },
        });

        // Calculate payout currency breakdowns
        const totalPayoutsByCurrency = { ...baseTotals };
        const pendingPayoutsByCurrency = { ...baseTotals };
        let totalPayouts = 0;
        let pendingPayouts = 0;

        for (const payout of allPayouts) {
            const amount = Number(payout.amount);
            // Get currency breakdown from linked earnings
            const earnings = await this.earnings.find({
                where: { payoutId: payout.id },
                relations: ['course', 'enrollment'],
            });

            if (earnings.length > 0) {
                // Use the currency from the first earning (or aggregate if multiple currencies)
                for (const earning of earnings) {
                    const cur = detectCurrency(earning);
                    const earningAmount = Number(earning.instructorEarning);
                    const payoutAmount = amount * (earningAmount / earnings.reduce((sum, e) => sum + Number(e.instructorEarning), 0));
                    
                    if (payout.status === PayoutStatus.PAID) {
                        totalPayoutsByCurrency[cur] += payoutAmount;
                    }
                    if (payout.status === PayoutStatus.REQUESTED || payout.status === PayoutStatus.APPROVED) {
                        pendingPayoutsByCurrency[cur] += payoutAmount;
                    }
                }
            } else {
                // Fallback to USDT if no earnings linked
                if (payout.status === PayoutStatus.PAID) {
                    totalPayoutsByCurrency.USDT += amount;
                }
                if (payout.status === PayoutStatus.REQUESTED || payout.status === PayoutStatus.APPROVED) {
                    pendingPayoutsByCurrency.USDT += amount;
                }
            }

            if (payout.status === PayoutStatus.PAID) {
                totalPayouts += amount;
            }
            if (payout.status === PayoutStatus.REQUESTED || payout.status === PayoutStatus.APPROVED) {
                pendingPayouts += amount;
            }
        }

        return {
            totalPlatformRevenue,
            totalInstructorLiabilities,
            paidEarnings,
            pendingEarnings,
            totalPayouts,
            pendingPayouts,
            totalPlatformRevenueByCurrency,
            totalInstructorLiabilitiesByCurrency,
            paidEarningsByCurrency,
            pendingEarningsByCurrency,
            totalPayoutsByCurrency,
            pendingPayoutsByCurrency,
        };
    }

    /**
     * Get instructor earnings summary (all instructors)
     */
    async getInstructorsSummary(): Promise<
        Array<{
            instructorId: string;
            instructorName: string;
            instructorEmail: string;
            totalEarned: number;
            paidAmount: number;
            pendingPayout: number;
            availableBalance: number;
            totalEarnedByCurrency: CurrencyTotals;
            paidAmountByCurrency: CurrencyTotals;
            pendingPayoutByCurrency: CurrencyTotals;
            availableBalanceByCurrency: CurrencyTotals;
        }>
    > {
        const instructors = await this.users.find({
            where: { role: UserRole.INSTRUCTOR, deletedAt: IsNull() },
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

        const summaries = await Promise.all(
            instructors.map(async (instructor) => {
                const earnings = await this.earnings.find({
                    where: { instructorId: instructor.id },
                    relations: ['course', 'enrollment'],
                });

                const payouts = await this.payouts.find({
                    where: {
                        instructorId: instructor.id,
                        deletedAt: IsNull(),
                    },
                });

                const baseTotals: CurrencyTotals = { MMK: 0, Baht: 0, USDT: 0 };
                const totalEarnedByCurrency = { ...baseTotals };
                const paidAmountByCurrency = { ...baseTotals };
                const availableBalanceByCurrency = { ...baseTotals };

                let totalEarned = 0;
                let paidAmount = 0;
                let availableBalance = 0;
                const now = new Date();

                for (const e of earnings) {
                    const amount = Number(e.instructorEarning);
                    const cur = detectCurrency(e);

                    totalEarned += amount;
                    totalEarnedByCurrency[cur] += amount;

                    if (e.status === EarningStatus.PAID) {
                        paidAmount += amount;
                        paidAmountByCurrency[cur] += amount;
                    }

                    if (
                        e.status === EarningStatus.PENDING &&
                        (!e.availableAt || e.availableAt <= now) &&
                        !e.payoutId
                    ) {
                        availableBalance += amount;
                        availableBalanceByCurrency[cur] += amount;
                    }
                }

                // Calculate pending payout by currency
                const pendingPayoutByCurrency = { ...baseTotals };
                let pendingPayout = 0;

                for (const payout of payouts) {
                    if (
                        payout.status === PayoutStatus.REQUESTED ||
                        payout.status === PayoutStatus.APPROVED
                    ) {
                        const amount = Number(payout.amount);
                        pendingPayout += amount;

                        // Get currency from linked earnings
                        const payoutEarnings = await this.earnings.find({
                            where: { payoutId: payout.id },
                            relations: ['course', 'enrollment'],
                        });

                        if (payoutEarnings.length > 0) {
                            for (const earning of payoutEarnings) {
                                const cur = detectCurrency(earning);
                                const earningAmount = Number(earning.instructorEarning);
                                const totalEarningAmount = payoutEarnings.reduce(
                                    (sum, e) => sum + Number(e.instructorEarning),
                                    0,
                                );
                                const payoutAmount = amount * (earningAmount / totalEarningAmount);
                                pendingPayoutByCurrency[cur] += payoutAmount;
                            }
                        } else {
                            pendingPayoutByCurrency.USDT += amount;
                        }
                    }
                }

                return {
                    instructorId: instructor.id,
                    instructorName: instructor.fullName || instructor.email,
                    instructorEmail: instructor.email,
                    totalEarned,
                    paidAmount,
                    pendingPayout,
                    availableBalance,
                    totalEarnedByCurrency,
                    paidAmountByCurrency,
                    pendingPayoutByCurrency,
                    availableBalanceByCurrency,
                };
            }),
        );

        return summaries.sort((a, b) => b.totalEarned - a.totalEarned);
    }
}
