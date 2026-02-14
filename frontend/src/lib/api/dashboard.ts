import { get } from './client';
import type { Course } from './courses';
import type { AdminUser } from './users';

export interface DashboardStats {
  totalUsers: number;
  totalCourses: number;
  totalCategories: number;
  totalEnrollments: number;
}

export const dashboardApi = {
  getStats: (): Promise<DashboardStats> => {
    return get<DashboardStats>('/dashboard/stats');
  },

  getRecentCourses: (limit = 5): Promise<Course[]> => {
    return get<Course[]>(`/dashboard/recent-courses?limit=${limit}`);
  },

  getRecentUsers: (limit = 5): Promise<AdminUser[]> => {
    return get<AdminUser[]>(`/dashboard/recent-users?limit=${limit}`);
  },
};
