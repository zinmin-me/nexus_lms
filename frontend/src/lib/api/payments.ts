import { get, post } from './client';

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface Payment {
  id: string;
  courseId: string;
  courseTitle?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
}

export interface CreatePaymentIntentDto {
  courseId: string;
}

export interface CreatePaymentIntentResponse {
  clientSecret: string;
  paymentId: string;
}

export const paymentsApi = {
  createIntent: (
    dto: CreatePaymentIntentDto,
  ): Promise<CreatePaymentIntentResponse> => {
    return post<CreatePaymentIntentResponse, CreatePaymentIntentDto>(
      '/payments/create-intent',
      dto,
    );
  },

  getMyPayments: (): Promise<Payment[]> => {
    return get<Payment[]>('/payments/my-payments');
  },
};
