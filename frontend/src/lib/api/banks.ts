import { get, post, patch, del } from './client';

export interface Bank {
  id: string;
  name: string;
  accountNumber: string;
  accountHolder: string;
  network?: string;
  description?: string;
  logoUrl?: string;
  currency?: 'MMK' | 'Baht' | 'USDT';
  isActive: boolean;
  referenceFormat?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBankDto {
  name?: string;
  accountNumber: string;
  accountHolder?: string;
  network?: string;
  description?: string;
  logoUrl?: string;
  currency?: 'MMK' | 'Baht' | 'USDT';
}

export interface UpdateBankDto {
  name?: string;
  accountNumber?: string;
  accountHolder?: string;
  network?: string;
  description?: string;
  logoUrl?: string;
  currency?: 'MMK' | 'Baht' | 'USDT';
  isActive?: boolean;
}

export const banksApi = {
  getAll: (activeOnly?: boolean): Promise<Bank[]> => {
    const query = activeOnly ? '?activeOnly=true' : '';
    return get<Bank[]>(`/banks${query}`);
  },

  getActive: (): Promise<Bank[]> => {
    return get<Bank[]>('/banks/active');
  },

  getById: (id: string): Promise<Bank> => {
    return get<Bank>(`/banks/${id}`);
  },

  create: (dto: CreateBankDto): Promise<Bank> => {
    return post<Bank, CreateBankDto>('/banks', dto);
  },

  update: (id: string, dto: UpdateBankDto): Promise<Bank> => {
    return patch<Bank, UpdateBankDto>(`/banks/${id}`, dto);
  },

  remove: (id: string): Promise<void> => {
    return del<void>(`/banks/${id}`);
  },

  uploadLogo: (file: File): Promise<{ url: string; filename: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    return post<{ url: string; filename: string }, FormData>(
      '/banks/upload-logo',
      formData,
    );
  },
};
