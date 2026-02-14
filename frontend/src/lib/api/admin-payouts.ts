import { get, patch } from './client';
import type { PayoutStatus, PayoutMethod } from './instructor-payouts';

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface AdminPayout {
  id: string;
  instructorId: string;
  instructorName: string;
  instructorEmail: string;
  amount: number;
  status: PayoutStatus;
  paymentMethod?: PayoutMethod;
  paymentReference?: string;
  notes?: string;
  rejectionReason?: string;
  processorName?: string;
  requestedAt?: string;
  approvedAt?: string;
  paidAt?: string;
  createdAt: string;
  amountByCurrency?: CurrencyTotals;
}

export interface MarkPayoutPaidDto {
  paymentMethod: PayoutMethod;
  paymentReference: string;
  notes?: string;
}

export interface RejectPayoutDto {
  reason: string;
}

export const adminPayoutsApi = {
  getAll: (filters?: { status?: PayoutStatus; instructorId?: string }): Promise<AdminPayout[]> => {
    const queryParams = new URLSearchParams();
    if (filters?.status) queryParams.append('status', filters.status);
    if (filters?.instructorId) queryParams.append('instructorId', filters.instructorId);
    const query = queryParams.toString();
    return get<AdminPayout[]>(`/admin/payouts${query ? `?${query}` : ''}`);
  },

  getById: (id: string): Promise<AdminPayout> => {
    return get<AdminPayout>(`/admin/payouts/${id}`);
  },

  approve: (id: string): Promise<{ id: string; status: PayoutStatus; approvedAt?: string }> => {
    return patch<{ id: string; status: PayoutStatus; approvedAt?: string }, void>(
      `/admin/payouts/${id}/approve`,
      undefined,
    );
  },

  markAsPaid: (id: string, dto: MarkPayoutPaidDto): Promise<{ id: string; status: PayoutStatus; paidAt?: string; paymentMethod?: PayoutMethod; paymentReference?: string }> => {
    return patch<{ id: string; status: PayoutStatus; paidAt?: string; paymentMethod?: PayoutMethod; paymentReference?: string }, MarkPayoutPaidDto>(
      `/admin/payouts/${id}/paid`,
      dto,
    );
  },

  reject: (id: string, dto: RejectPayoutDto): Promise<{ id: string; status: PayoutStatus; rejectionReason?: string }> => {
    return patch<{ id: string; status: PayoutStatus; rejectionReason?: string }, RejectPayoutDto>(
      `/admin/payouts/${id}/reject`,
      dto,
    );
  },
};
