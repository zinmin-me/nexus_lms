import { get, post, patch } from './client';

export type PayoutStatus = 'requested' | 'approved' | 'paid' | 'rejected' | 'cancelled';
export type PayoutMethod = 'bank_transfer' | 'paypal' | 'stripe' | 'other';

export interface InstructorPayout {
  id: string;
  amount: number;
  status: PayoutStatus;
  paymentMethod?: PayoutMethod;
  paymentReference?: string;
  notes?: string;
  rejectionReason?: string;
  requestedAt?: string;
  approvedAt?: string;
  paidAt?: string;
  createdAt: string;
  amountByCurrency?: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
}


export interface MarkPayoutPaidDto {
  paymentMethod: PayoutMethod;
  paymentReference: string;
  notes?: string;
}

export interface RejectPayoutDto {
  reason: string;
}

export interface AvailableBalance {
  availableBalance: number;
  availableBalanceByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
}

export interface RequestPayoutDto {
  amount: number;
  currency?: 'MMK' | 'Baht' | 'USDT';
}

export const instructorPayoutsApi = {
  getAvailableBalance: (): Promise<AvailableBalance> => {
    return get<AvailableBalance>('/instructor/payouts/available-balance');
  },

  requestPayout: (dto: RequestPayoutDto): Promise<InstructorPayout> => {
    return post<InstructorPayout, RequestPayoutDto>('/instructor/payouts/request', dto);
  },

  getMyPayouts: (): Promise<InstructorPayout[]> => {
    return get<InstructorPayout[]>('/instructor/payouts');
  },
};
