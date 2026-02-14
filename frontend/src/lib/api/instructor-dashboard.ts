import { get } from './client';

export interface DashboardMetrics {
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
  };
  courseSalesTrend: Array<{
    date: string;
    sales: number;
    revenue: number;
  }>;
  courseCompletionRate: number;
  averageCourseRating: number;
}

export interface ActivityItem {
  id: string;
  type: 'enrollment' | 'lesson_completion' | 'course_review';
  studentName: string;
  courseName: string;
  courseId: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface TodoItem {
  id: string;
  type: 'unanswered_question' | 'draft_course' | 'draft_lesson' | 'low_completion';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  courseId?: string;
  courseName?: string;
  actionUrl: string;
}

export interface CurrencyTotals {
  MMK: number;
  Baht: number;
  USDT: number;
}

export interface EarningsSnapshot {
  today: number;
  thisMonth: number;
  pendingBalance: number;
  availableBalance: number;
  byCurrency: {
    today: CurrencyTotals;
    thisMonth: CurrencyTotals;
    pendingBalance: CurrencyTotals;
    availableBalance: CurrencyTotals;
  };
}

export interface EngagementInsight {
  mostActiveCourse: {
    courseId: string;
    courseName: string;
    enrollmentCount: number;
  } | null;
  highestDropOffCourse: {
    courseId: string;
    courseName: string;
    dropOffRate: number;
  } | null;
  averageLessonCompletionTime: number;
  engagementTrend: 'up' | 'down' | 'stable';
}

export interface DashboardData {
  metrics: DashboardMetrics;
  recentActivity: ActivityItem[];
  todos: TodoItem[];
  earningsSnapshot: EarningsSnapshot;
  engagementInsights: EngagementInsight;
  draftCounts: {
    courses: number;
    lessons: number;
  };
  publishedCounts: {
    courses: number;
  };
}

export const instructorDashboardApi = {
  getDashboard: (startDate?: string, endDate?: string): Promise<DashboardData> => {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const query = params.toString() ? `?${params.toString()}` : '';
    return get<DashboardData>(`/instructor/dashboard${query}`);
  },
};
