import { get, patch } from './client';

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface GlobalOverview {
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
}

export interface InstructorSummary {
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
}

export interface AdjustEarningDto {
  adjustmentAmount: number;
  reason: string;
}

export const adminEarningsApi = {
  getOverview: (): Promise<GlobalOverview> => {
    return get<GlobalOverview>('/admin/earnings/overview');
  },

  getInstructors: (): Promise<InstructorSummary[]> => {
    return get<InstructorSummary[]>('/admin/earnings/instructors');
  },

  adjustEarning: (earningId: string, dto: AdjustEarningDto): Promise<{ id: string; instructorEarning: number; status: string; adjustmentReason?: string }> => {
    return patch<{ id: string; instructorEarning: number; status: string; adjustmentReason?: string }, AdjustEarningDto>(
      `/admin/earnings/${earningId}/adjust`,
      dto,
    );
  },
};
