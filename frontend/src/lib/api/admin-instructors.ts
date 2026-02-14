import { get, post } from './client';

export interface AdminInstructorListItem {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'suspended';
  coursesCount: number;
  totalEarnings: number;
  joinedAt: string;
   platformCommission: number;
}

export interface AdminInstructorDetails {
  instructor: {
    id: string;
    email: string;
    fullName?: string;
    isActive: boolean;
    createdAt: string;
  };
  courses: any[];
  earningsSummary: {
    totalEarned: number;
    earningsCount: number;
  };
  payouts: any[];
  commissionOverride: number | null;
  audits: any[];
}

export const adminInstructorsApi = {
  list: (): Promise<AdminInstructorListItem[]> => {
    return get<AdminInstructorListItem[]>('/admin/instructors');
  },

  getById: (id: string): Promise<AdminInstructorDetails> => {
    return get<AdminInstructorDetails>(`/admin/instructors/${id}`);
  },

  suspend: (id: string, reason: string) => {
    return post(`/admin/instructors/${id}/suspend`, { reason });
  },

  activate: (id: string) => {
    return post(`/admin/instructors/${id}/activate`, {});
  },

  updateCommission: (id: string, commissionRate: number) => {
    return post(`/admin/instructors/${id}/commission`, { commissionRate });
  },
};

