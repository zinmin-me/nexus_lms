import { get, post, patch, del } from './client';

export type EnrollmentStatus = 'active' | 'completed' | 'cancelled';

export interface Enrollment {
  id: string;
  studentId: string;
  studentEmail: string;
  studentName?: string;
  courseId: string;
  courseTitle: string;
  courseInstructor?: string;
  status: EnrollmentStatus;
  progress: number;
  completedAt?: string;
  lastAccessedAt?: string;
  createdAt: string;
  updatedAt: string;
  canTakeQuiz?: boolean;
  quizCompleted?: boolean;
  courseQuizId?: string;
}

export interface CreateEnrollmentDto {
  studentId: string;
  courseId: string;
  status?: EnrollmentStatus;
}

export interface UpdateEnrollmentDto {
  status?: EnrollmentStatus;
  progress?: number;
}

export const enrollmentsApi = {
  getAll: (params?: {
    courseId?: string;
    studentId?: string;
    status?: EnrollmentStatus;
  }): Promise<Enrollment[]> => {
    const queryParams = new URLSearchParams();
    if (params?.courseId) queryParams.append('courseId', params.courseId);
    if (params?.studentId) queryParams.append('studentId', params.studentId);
    if (params?.status) queryParams.append('status', params.status);
    const query = queryParams.toString();
    return get<Enrollment[]>(`/enrollments${query ? `?${query}` : ''}`);
  },

  getById: (id: string): Promise<Enrollment> => {
    return get<Enrollment>(`/enrollments/${id}`);
  },

  create: (dto: CreateEnrollmentDto): Promise<Enrollment> => {
    return post<Enrollment, CreateEnrollmentDto>('/enrollments', dto);
  },

  update: (id: string, dto: UpdateEnrollmentDto): Promise<Enrollment> => {
    return patch<Enrollment, UpdateEnrollmentDto>(`/enrollments/${id}`, dto);
  },

  remove: (id: string): Promise<void> => {
    return del<void>(`/enrollments/${id}`);
  },

  purchase: (courseId: string): Promise<Enrollment> => {
    return post<Enrollment, { courseId: string }>('/student/enrollments/purchase', {
      courseId,
    });
  },

  getMyEnrollments: (params?: {
    status?: EnrollmentStatus;
  }): Promise<Enrollment[]> => {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    const query = queryParams.toString();
    return get<Enrollment[]>(`/student/enrollments${query ? `?${query}` : ''}`);
  },
};
