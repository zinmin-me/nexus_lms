import { get } from './client';

export type EarningStatus = 'pending' | 'paid' | 'cancelled' | 'adjusted';

export interface InstructorEarning {
  id: string;
  courseId: string;
  courseTitle: string;
  enrollmentId: string;
  coursePrice: number;
  platformCommissionPercent: number;
  platformCommissionAmount: number;
  instructorEarning: number;
  status: EarningStatus;
  paidAt?: string;
  availableAt?: string;
  adjustmentReason?: string;
  createdAt: string;
  // Currency information
  currency?: 'MMK' | 'Baht' | 'USDT';
  instructorEarningByCurrency?: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  coursePriceByCurrency?: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
}

export interface EarningsSummary {
  totalEarnings: number;
  pendingEarnings: number;
  paidEarnings: number;
  availableBalance: number;
  currentMonthEarnings: number;
  totalSales: number;
  // Per-currency breakdowns
  totalEarningsByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  pendingEarningsByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  paidEarningsByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  availableBalanceByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  currentMonthEarningsByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
}

export interface CourseBreakdown {
  courseId: string;
  courseTitle: string;
  enrollments: number;
  grossRevenue: number;
  netEarnings: number;
  grossRevenueByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  netEarningsByCurrency: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
}

export interface CommissionInfo {
  commissionRate: number | null; // null => uses default
  defaultCommissionRate: number;
}

export const instructorEarningsApi = {
  getSummary: (): Promise<EarningsSummary> => {
    return get<EarningsSummary>('/instructor/earnings/summary');
  },

  getCourses: (): Promise<CourseBreakdown[]> => {
    return get<CourseBreakdown[]>('/instructor/earnings/courses');
  },

  getTransactions: (): Promise<InstructorEarning[]> => {
    return get<InstructorEarning[]>('/instructor/earnings/transactions');
  },

  getCommission: (): Promise<CommissionInfo> => {
    return get<CommissionInfo>('/instructor/earnings/commission');
  },
};
