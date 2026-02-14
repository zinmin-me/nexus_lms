import { get, patch } from './client';

export interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit';
  source:
    | 'manual_payment'
    | 'refund'
    | 'admin_adjustment'
    | 'course_purchase';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description?: string;
  createdAt: string;
}

export interface WalletBalance {
  balance?: number; // Single currency (when currency query param is used)
  currency?: 'MMK' | 'Baht' | 'USDT';
  MMK?: number; // All balances (when no currency param)
  Baht?: number;
  USDT?: number;
}

export const walletApi = {
  async getBalance(currency?: 'MMK' | 'Baht' | 'USDT'): Promise<WalletBalance> {
    const params = currency ? `?currency=${currency}` : '';
    return get<WalletBalance>(`/wallet/balance${params}`);
  },

  async getAllBalances(): Promise<{ MMK: number; Baht: number; USDT: number }> {
    return get<{ MMK: number; Baht: number; USDT: number }>('/wallet/balance');
  },

  async getTransactions(): Promise<WalletTransaction[]> {
    return get<WalletTransaction[]>('/wallet/transactions');
  },

  async adjustBalance(
    userId: string,
    amount: number,
    reason: string,
  ): Promise<WalletTransaction> {
    return patch<WalletTransaction, { userId: string; amount: number; reason: string }>(
      '/wallet/adjust',
      {
        userId,
        amount,
        reason,
      },
    );
  },
};
