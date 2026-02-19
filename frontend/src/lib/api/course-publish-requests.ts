import { get, post, patch } from './client';

export enum PublishRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export interface CoursePublishRequest {
  id: string;
  courseId: string;
  course: {
    id: string;
    title: string;
    instructor: {
      id: string;
      fullName?: string;
      email: string;
    };
  };
  instructorId: string;
  instructor: {
    id: string;
    fullName?: string;
    email: string;
  };
  status: PublishRequestStatus;
  reviewedBy?: string;
  reviewer?: {
    id: string;
    fullName?: string;
    email: string;
  };
  rejectionReason?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RejectRequestDto {
  reason?: string;
}

export const coursePublishRequestsApi = {
  createRequest: (courseId: string): Promise<CoursePublishRequest> => {
    return post<CoursePublishRequest, {}>(`/course-publish-requests/course/${courseId}`, {});
  },

  getPendingRequests: (): Promise<CoursePublishRequest[]> => {
    return get<CoursePublishRequest[]>('/course-publish-requests/pending');
  },

  getMyRequests: (): Promise<CoursePublishRequest[]> => {
    return get<CoursePublishRequest[]>('/course-publish-requests/my-requests');
  },

  getRequestByCourse: (courseId: string): Promise<CoursePublishRequest | null> => {
    return get<CoursePublishRequest | null>(`/course-publish-requests/course/${courseId}`);
  },

  approveRequest: (requestId: string): Promise<any> => {
    return patch<any, {}>(`/course-publish-requests/${requestId}/approve`, {});
  },

  rejectRequest: (requestId: string, reason?: string): Promise<CoursePublishRequest> => {
    return patch<CoursePublishRequest, RejectRequestDto>(
      `/course-publish-requests/${requestId}/reject`,
      { reason },
    );
  },
};
