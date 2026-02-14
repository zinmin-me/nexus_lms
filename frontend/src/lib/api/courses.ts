import { get, post, put, patch, del } from './client';
import { API_BASE_URL } from './api';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from '../utils/token';
import { refreshToken as refreshTokenApi } from './auth';

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription?: string;
  status: 'draft' | 'published' | 'archived';
  thumbnailUrl?: string;
  priceMMK?: number;
  priceBaht?: number;
  priceUSDT?: number;
  price?: number; // Legacy field for backward compatibility
  aiGenerated?: boolean; // Flag to mark AI-generated content
  instructor: {
    id: string;
    email: string;
    fullName?: string;
  };
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  studentCount: number;
  durationMinutes: number;
  rating?: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
  featured: boolean;
}

export interface CreateCourseDto {
  title: string;
  description: string;
  shortDescription?: string;
  status?: 'draft' | 'published' | 'archived';
  thumbnailUrl?: string;
  priceMMK?: number;
  priceBaht?: number;
  priceUSDT?: number;
  price?: number; // Legacy field
  categoryId?: string;
  durationMinutes?: number;
  aiGenerated?: boolean;
  featured?: boolean;
}

export interface UpdateCourseDto {
  title?: string;
  description?: string;
  shortDescription?: string;
  status?: 'draft' | 'published' | 'archived';
  thumbnailUrl?: string;
  priceMMK?: number;
  priceBaht?: number;
  priceUSDT?: number;
  price?: number; // Legacy field
  categoryId?: string;
  durationMinutes?: number;
  aiGenerated?: boolean;
  featured?: boolean;
}

export const coursesApi = {
  getAll: (params?: {
    status?: string;
    instructorId?: string;
    categoryId?: string;
    published?: string;
  }): Promise<Course[]> => {
    const queryParams = new URLSearchParams(params as Record<string, string>);
    return get<Course[]>(`/courses?${queryParams.toString()}`);
  },

  getPublished: (): Promise<Course[]> => {
    return get<Course[]>('/courses/published');
  },

  getFeatured: (): Promise<Course[]> => {
    return get<Course[]>('/courses/featured');
  },

  getById: (id: string): Promise<Course> => {
    return get<Course>(`/courses/${id}`);
  },

  create: (dto: CreateCourseDto): Promise<Course> => {
    return post<Course, CreateCourseDto>('/courses', dto);
  },

  update: (id: string, dto: UpdateCourseDto): Promise<Course> => {
    return put<Course, UpdateCourseDto>(`/courses/${id}`, dto);
  },

  publish: (id: string): Promise<Course> => {
    return patch<Course, never>(`/courses/${id}/publish`, undefined as never);
  },

  unpublish: (id: string): Promise<Course> => {
    return patch<Course, never>(`/courses/${id}/unpublish`, undefined as never);
  },

  delete: (id: string): Promise<void> => {
    return del<void>(`/courses/${id}`);
  },
};

export interface UploadImageResponse {
  filename: string;
  url: string;
}

export async function uploadCourseImage(
  file: File,
): Promise<UploadImageResponse> {
  const formData = new FormData();
  formData.append('file', file);

  let accessToken = getAccessToken();
  const headers: Record<string, string> = {};

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE_URL}/courses/upload-image`, {
    method: 'POST',
    headers,
    body: formData,
  });

  // Handle 401 Unauthorized - try to refresh token
  if (res.status === 401 && accessToken) {
    const refreshTokenValue = getRefreshToken();

    if (refreshTokenValue) {
      try {
        const refreshResponse = await refreshTokenApi(refreshTokenValue);
        setTokens(refreshResponse.accessToken, refreshResponse.refreshToken || refreshTokenValue);

        // Retry original request with new access token
        headers['Authorization'] = `Bearer ${refreshResponse.accessToken}`;
        res = await fetch(`${API_BASE_URL}/courses/upload-image`, {
          method: 'POST',
          headers,
          body: formData,
        });
      } catch {
        // Refresh failed, clear tokens and redirect to login
        clearTokens();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        throw new Error('Session expired. Please login again.');
      }
    } else {
      clearTokens();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      throw new Error('Session expired. Please login again.');
    }
  }

  if (!res.ok) {
    const error = await res.json().catch(() => ({
      message: 'Image upload failed',
    }));
    throw new Error(error.message || 'Image upload failed');
  }

  return (await res.json()) as UploadImageResponse;
}
