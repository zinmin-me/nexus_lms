import { get, post } from './client';

export interface StudentSummary {
  id: string;
  email: string;
  fullName?: string;
  isActive: boolean;
  deactivationReason?: string;
  walletBalance: number;
  walletBalanceByCurrency?: {
    MMK: number;
    Baht: number;
    USDT: number;
  };
  enrollmentCount: number;
  lastLogin?: string;
  createdAt: string;
}

export interface StudentDetails extends StudentSummary {
  enrollments: Array<{
    id: string;
    courseId: string;
    courseTitle: string;
    courseInstructor: string;
    status: string;
    progress: number;
    createdAt: string;
    lastAccessedAt?: string;
  }>;
  walletTransactions: Array<{
    id: string;
    type: 'credit' | 'debit';
    amount: number;
  currency: 'MMK' | 'Baht' | 'USDT';
    source: string;
    description?: string;
    createdAt: string;
  }>;
  recentSessions: Array<{
    id: string;
    ipAddress?: string;
    userAgent?: string;
    isActive: boolean;
    createdAt: string;
    lastActivityAt?: string;
  }>;
  updatedAt: string;
}

export interface SuspendStudentDto {
  isActive: boolean;
  reason?: string;
}

export interface AdjustWalletDto {
  amount: number;
  reason: string;
  currency?: 'MMK' | 'Baht' | 'USDT';
}

export interface EnrollStudentDto {
  courseId: string;
  freeAccess?: boolean;
}

export interface RevokeEnrollmentDto {
  reason?: string;
}

export interface ResetPasswordDto {
  newPassword: string;
}

export const adminStudentsApi = {
  getAll: (filters?: {
    status?: 'active' | 'suspended' | 'banned';
    search?: string;
  }): Promise<StudentSummary[]> => {
    const queryParams = new URLSearchParams();
    if (filters?.status) queryParams.append('status', filters.status);
    if (filters?.search) queryParams.append('search', filters.search);
    const query = queryParams.toString();
    return get<StudentSummary[]>(`/admin/students${query ? `?${query}` : ''}`);
  },

  getById: (id: string): Promise<StudentDetails> => {
    return get<StudentDetails>(`/admin/students/${id}`);
  },

  suspend: (id: string, dto: SuspendStudentDto): Promise<StudentSummary> => {
    return post<StudentSummary, SuspendStudentDto>(
      `/admin/students/${id}/suspend`,
      dto,
    );
  },

  adjustWallet: (
    id: string,
    dto: AdjustWalletDto,
  ): Promise<{ id: string; walletBalance: number }> => {
    return post<{ id: string; walletBalance: number }, AdjustWalletDto>(
      `/admin/students/${id}/wallet/adjust`,
      dto,
    );
  },

  enroll: (id: string, dto: EnrollStudentDto): Promise<any> => {
    return post<any, EnrollStudentDto>(`/admin/students/${id}/enroll`, dto);
  },

  revokeEnrollment: (
    enrollmentId: string,
    dto: RevokeEnrollmentDto,
  ): Promise<{ success: boolean }> => {
    return post<{ success: boolean }, RevokeEnrollmentDto>(
      `/admin/students/enrollments/${enrollmentId}/revoke`,
      dto,
    );
  },

  forceLogout: (id: string): Promise<{ success: boolean }> => {
    return post<{ success: boolean }, {}>(`/admin/students/${id}/logout`, {});
  },

  resetPassword: (
    id: string,
    dto: ResetPasswordDto,
  ): Promise<{ success: boolean }> => {
    return post<{ success: boolean }, ResetPasswordDto>(
      `/admin/students/${id}/reset-password`,
      dto,
    );
  },
};
