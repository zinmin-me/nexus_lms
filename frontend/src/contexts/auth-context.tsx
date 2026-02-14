'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '@/lib/types/auth';
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  getUserFromToken,
} from '@/lib/utils/token';
import { login as loginApi, register as registerApi, logout as logoutApi } from '@/lib/api/auth';
import { usersApi } from '@/lib/api/users';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if user is authenticated on mount
    const checkAuth = async () => {
      const accessToken = getAccessToken();
      if (accessToken) {
        try {
          // Decode JWT token to extract user information
          const userData = getUserFromToken(accessToken);
          // Fetch full user profile from API
          try {
            const profile = await usersApi.getMe();
            setUser({
              id: profile.id,
              email: profile.email,
              role: profile.role as User['role'],
              fullName: profile.fullName,
              profileImageUrl: profile.profileImageUrl,
              createdAt: profile.createdAt,
              preferredCurrency: profile.preferredCurrency || 'USDT',
            });
          } catch {
            // If API call fails, fall back to JWT data
            setUser({
              id: userData.id,
              email: userData.email,
              role: userData.role,
              fullName: undefined,
            });
          }
        } catch {
          clearTokens();
        }
      }
      setIsLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const response = await loginApi({ email, password });
    setTokens(response.accessToken, response.refreshToken);
    // Fetch full user profile from API
    try {
      const profile = await usersApi.getMe();
      setUser({
        id: profile.id,
        email: profile.email,
        role: profile.role as User['role'],
        fullName: profile.fullName,
        profileImageUrl: profile.profileImageUrl,
        createdAt: profile.createdAt,
        preferredCurrency: profile.preferredCurrency || 'USDT',
      });
    } catch {
      // If API call fails, fall back to JWT data
      const userData = getUserFromToken(response.accessToken);
      setUser({
        id: userData.id,
        email: userData.email,
        role: userData.role,
        fullName: undefined,
      });
    }
  };

  const register = async (email: string, password: string, fullName?: string) => {
    // OTP-based signup: backend sends verification email, no tokens yet
    await registerApi({ email, password, fullName });
  };

  const logout = async () => {
    const refreshTokenValue = getRefreshToken();
    if (refreshTokenValue) {
      await logoutApi(refreshTokenValue);
    }
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
