import { get, post, patch, del } from './client';
import { API_BASE_URL } from './api';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from '../utils/token';
import { refreshToken as refreshTokenApi } from './auth';

export type LessonType = 'video' | 'text' | 'quiz' | 'assignment';

export interface Lesson {
  id: string;
  title: string;
  description?: string;
  type: LessonType;
  content?: string;
  order: number;
  duration?: number;
  isPublished: boolean;
  isPreview: boolean;
  sectionId: string;
}

export interface CreateLessonDto {
  title: string;
  description?: string;
  type?: LessonType;
  content?: string;
  order: number;
  duration?: number;
  sectionId: string;
  isPublished?: boolean;
  isPreview?: boolean;
}

export interface UpdateLessonDto {
  title?: string;
  description?: string;
  type?: LessonType;
  content?: string;
  order?: number;
  duration?: number;
  isPublished?: boolean;
  isPreview?: boolean;
}

export interface UploadVideoResponse {
  filename: string;
  url: string;
}

export interface Section {
  id: string;
  title: string;
  description?: string;
  order: number;
  courseId: string;
}

export interface LessonProgress {
  status: 'not_started' | 'in_progress' | 'completed';
  watchPercentage: number;
  watchDurationSeconds: number;
  startedAt?: string;
  completedAt?: string;
  lastAccessedAt?: string;
}

export interface StudentLessonResponse {
  lesson: Lesson;
  enrollment: {
    id: string;
    progress: number;
    status: string;
  };
  progress: LessonProgress | null;
  canAccess: boolean;
}

export interface CourseStructureItem {
  section: {
    id: string;
    title: string;
    order: number;
    isLocked: boolean;
    unlockAt?: string;
  };
  lessons: Array<{
    id: string;
    title: string;
    order: number;
    type: string;
    isPreview: boolean;
    isLocked: boolean;
    progress: {
      status: 'not_started' | 'in_progress' | 'completed';
      watchPercentage: number;
      completedAt?: string;
    } | null;
  }>;
}

export interface NavigationLessons {
  previous: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
}

export interface UpdateProgressDto {
  status?: 'not_started' | 'in_progress' | 'completed';
  watchPercentage?: number;
  watchDurationSeconds?: number;
  videoTimestamp?: number;
}

export const lessonsApi = {
  getAll: (params?: {
    sectionId?: string;
    courseId?: string;
  }): Promise<Lesson[]> => {
    const query = params
      ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
      : '';
    return get<Lesson[]>(`/lessons${query}`);
  },

  getSectionsByCourse: (courseId: string): Promise<Section[]> => {
    return get<Section[]>(`/lessons/sections?courseId=${courseId}`);
  },

  create: (dto: CreateLessonDto): Promise<Lesson> => {
    return post<Lesson, CreateLessonDto>('/lessons', dto);
  },

  update: (id: string, dto: UpdateLessonDto): Promise<Lesson> => {
    return patch<Lesson, UpdateLessonDto>(`/lessons/${id}`, dto);
  },

  remove: (id: string): Promise<void> => {
    return del<void>(`/lessons/${id}`);
  },

  // Student lesson APIs
  getStudentLesson: (courseId: string, lessonId: string): Promise<StudentLessonResponse> => {
    return get<StudentLessonResponse>(`/student/courses/${courseId}/lessons/${lessonId}`);
  },

  getCourseStructure: (courseId: string): Promise<CourseStructureItem[]> => {
    return get<CourseStructureItem[]>(`/student/courses/${courseId}/lessons/course-structure`);
  },

  getNavigation: (courseId: string, lessonId: string): Promise<NavigationLessons> => {
    return get<NavigationLessons>(`/student/courses/${courseId}/lessons/${lessonId}/navigation`);
  },

  updateProgress: (courseId: string, lessonId: string, dto: UpdateProgressDto): Promise<LessonProgress> => {
    return post<LessonProgress, UpdateProgressDto>(`/student/courses/${courseId}/lessons/${lessonId}/progress`, dto);
  },

  /** Get a short-lived signed R2 URL for streaming a video (validates enrollment). */
  getVideoWatchUrl: (courseId: string, videoId: string): Promise<{ url: string }> => {
    return get<{ url: string }>(`/courses/${courseId}/videos/${videoId}/watch`);
  },
};

export async function uploadLessonVideo(
  file: File,
): Promise<UploadVideoResponse> {
  const formData = new FormData();
  formData.append('file', file);

  let accessToken = getAccessToken();
  const headers: Record<string, string> = {};

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE_URL}/lessons/upload-video`, {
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
        res = await fetch(`${API_BASE_URL}/lessons/upload-video`, {
          method: 'POST',
          headers,
          body: formData,
        });

        // If retry still returns 401, token refresh didn't help - redirect to login
        if (res.status === 401) {
          clearTokens();
          if (typeof window !== 'undefined') {
            window.location.href = '/login';
          }
          throw new Error('Session expired. Please login again.');
        }
      } catch (err) {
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
      message: 'Video upload failed',
    }));
    throw new Error(error.message || 'Video upload failed');
  }

  return (await res.json()) as UploadVideoResponse;
}
