import { get } from './client';

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface AdminDashboardMetrics {
  enrollments: {
    today: number;
    thisWeek: number;
    thisMonth: number;
  };
  revenue: {
    today: number;
    thisMonth: number;
    todayByCurrency: CurrencyTotals;
    thisMonthByCurrency: CurrencyTotals;
    totalByCurrency: CurrencyTotals;
  };
  enrollmentTrend: Array<{
    date: string;
    enrollments: number;
    revenue: number;
  }>;
  courseCompletionRate: number;
  totalRevenue: number;
  platformEarnings: {
    today: number;
    thisMonth: number;
    total: number;
    todayByCurrency: CurrencyTotals;
    thisMonthByCurrency: CurrencyTotals;
    totalByCurrency: CurrencyTotals;
  };
}

export interface AdminActivityItem {
  id: string;
  type: 'enrollment' | 'course_created' | 'user_registered' | 'payment_approved' | 'payout_processed';
  userName?: string;
  courseName?: string;
  amount?: number;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface PlatformInsight {
  topPerformingCourse: {
    courseId: string;
    courseName: string;
    enrollmentCount: number;
    revenue: number;
  } | null;
  mostActiveInstructor: {
    instructorId: string;
    instructorName: string;
    courseCount: number;
    totalEarnings: number;
  } | null;
  averageCourseCompletionRate: number;
  growthTrend: 'up' | 'down' | 'stable';
}

export interface AdminDashboardData {
  metrics: AdminDashboardMetrics;
  recentActivity: AdminActivityItem[];
  platformInsights: PlatformInsight;
  summary: {
    totalUsers: number;
    totalCourses: number;
    totalEnrollments: number;
    totalCategories: number;
    activeInstructors: number;
    activeStudents: number;
  };
}

export const adminDashboardApi = {
  getDashboard: (startDate?: string, endDate?: string): Promise<AdminDashboardData> => {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const query = params.toString() ? `?${params.toString()}` : '';
    return get<AdminDashboardData>(`/admin/dashboard${query}`);
  },
};
