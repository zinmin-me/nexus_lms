import { get } from './client';

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface AnalyticsOverview {
  totalUsers: number;
  activeUsers: number;
  instructors: number;
  students: number;
  totalCourses: number;
  publishedCourses: number;
  totalEnrollments: number;
  completedEnrollments: number;
  cancelledEnrollments: number;
  totalRevenue: number;
  totalRevenueByCurrency: CurrencyTotals;
}

export interface TopCourse {
  id: string;
  title: string;
  enrollmentsCount: number;
  revenue: number;
  revenueByCurrency: CurrencyTotals;
}

export const analyticsApi = {
  getOverview: (): Promise<AnalyticsOverview> => {
    return get<AnalyticsOverview>('/analytics/overview');
  },

  getTopCourses: (limit = 5): Promise<TopCourse[]> => {
    return get<TopCourse[]>(`/analytics/top-courses?limit=${limit}`);
  },
};

