import { get, post, patch } from './client';
import { API_BASE_URL } from './api';
import { getAccessToken } from '../utils/token';
import { User } from '../types/auth';

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  profileImageUrl?: string;
  role: string;
  createdAt: string;
  isActive: boolean;
  deactivationReason?: string | null;
  preferredCurrency?: 'MMK' | 'Baht' | 'USDT';
}

export interface AdminUser {
  id: string;
  email: string;
  fullName?: string;
  profileImageUrl?: string;
  role: string;
  createdAt: string;
  isActive: boolean;
  deactivationReason?: string | null;
}

export interface UploadProfileImageResponse {
  url: string;
  filename: string;
  user: UserProfile;
}

export const usersApi = {
  getMe: (): Promise<UserProfile> => {
    return get<UserProfile>('/users/me');
  },
  getAll: (): Promise<AdminUser[]> => {
    return get<AdminUser[]>('/users');
  },
  uploadProfileImage: async (file: File): Promise<UploadProfileImageResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const accessToken = getAccessToken();
    const res = await fetch(`${API_BASE_URL}/users/upload-profile-image`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(error.message || 'Upload failed');
    }

    return res.json();
  },
  updateProfileImage: (profileImageUrl: string): Promise<UserProfile> => {
    return patch<UserProfile, { profileImageUrl: string }>('/users/me/profile-image', {
      profileImageUrl,
    });
  },
  updatePreferredCurrency: (preferredCurrency: 'MMK' | 'Baht' | 'USDT'): Promise<UserProfile> => {
    return patch<UserProfile, { preferredCurrency: 'MMK' | 'Baht' | 'USDT' }>('/users/me/preferred-currency', {
      preferredCurrency,
    });
  },

  // Admin-only
  updateRole: (id: string, role: string): Promise<AdminUser> => {
    return patch<AdminUser, { role: string }>(`/users/${id}/role`, { role });
  },
  updateStatus: (
    id: string,
    isActive: boolean,
    reason?: string,
  ): Promise<AdminUser> => {
    const body: { isActive: boolean; reason?: string } = { isActive };
    if (isActive === false && reason !== undefined) body.reason = reason;
    return patch<AdminUser, typeof body>(`/users/${id}/status`, body);
  },
  create: (body: {
    email: string;
    password: string;
    fullName?: string;
    role: string;
    isActive: boolean;
    reason?: string;
  }): Promise<AdminUser> => {
    return post<AdminUser, typeof body>('/users', body);
  },
  update: (
    id: string,
    body: { email: string; fullName?: string; password?: string },
  ): Promise<AdminUser> => {
    return patch<AdminUser, typeof body>(`/users/${id}`, body);
  },
};
