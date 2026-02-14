export type UserRole = 'super_admin' | 'admin' | 'instructor' | 'student';

export const UserRole = {
  SUPER_ADMIN: 'super_admin' as const,
  ADMIN: 'admin' as const,
  INSTRUCTOR: 'instructor' as const,
  STUDENT: 'student' as const,
} as const;

export interface User {
  id: string;
  email: string;
  fullName?: string;
  profileImageUrl?: string;
  role: UserRole;
  createdAt?: string;
  preferredCurrency?: 'MMK' | 'Baht' | 'USDT';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterResponse {
  message: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken?: string;
}
