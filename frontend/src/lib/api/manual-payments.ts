import { get, post, patch } from './client';
import { banksApi, type Bank } from './banks';

export interface ManualPayment {
  id: string;
  studentId?: string;
  studentEmail?: string;
  studentName?: string;
  bankId?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  bankNetwork?: string;
  amount: number;
  currency?: 'MMK' | 'Baht' | 'USDT';
  network?: string;
  transactionId: string;
  screenshotUrl?: string;
  transactionDate: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  adminNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface CreateManualPaymentDto {
  amount: number;
  currency?: 'MMK' | 'Baht' | 'USDT';
  network?: string;
  transactionId: string;
  transactionDate?: string;
  bankId: string;
  screenshotUrl?: string;
}

export const manualPaymentsApi = {
  async getBanks(currency?: 'MMK' | 'Baht' | 'USDT', network?: string): Promise<Bank[]> {
    const params = new URLSearchParams();
    if (currency) params.append('currency', currency);
    if (network) params.append('network', network);
    const query = params.toString();
    return get<Bank[]>(`/manual-payments/banks${query ? `?${query}` : ''}`);
  },

  async createRequest(
    data: CreateManualPaymentDto,
  ): Promise<ManualPayment> {
    return post<ManualPayment, CreateManualPaymentDto>('/manual-payments/request', data);
  },

  async uploadScreenshot(file: File): Promise<{ url: string; filename: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return post<{ url: string; filename: string }, FormData>(
      '/manual-payments/upload-screenshot',
      formData,
    );
  },

  async getMyPayments(): Promise<ManualPayment[]> {
    return get<ManualPayment[]>('/manual-payments/my-payments');
  },

  async getAllPayments(filters?: {
    status?: 'pending' | 'approved' | 'rejected';
  }): Promise<ManualPayment[]> {
    const queryParams = new URLSearchParams();
    if (filters?.status) {
      queryParams.append('status', filters.status);
    }
    const query = queryParams.toString();
    return get<ManualPayment[]>(`/manual-payments${query ? `?${query}` : ''}`);
  },

  async getPayment(id: string): Promise<ManualPayment> {
    return get<ManualPayment>(`/manual-payments/${id}`);
  },

  async approvePayment(
    id: string,
    notes?: string,
  ): Promise<ManualPayment> {
    return patch<ManualPayment, { notes?: string }>(
      `/manual-payments/${id}/approve`,
      { notes },
    );
  },

  async rejectPayment(
    id: string,
    reason: string,
    notes?: string,
  ): Promise<ManualPayment> {
    return patch<ManualPayment, { reason: string; notes?: string }>(
      `/manual-payments/${id}/reject`,
      { reason, notes },
    );
  },
};
