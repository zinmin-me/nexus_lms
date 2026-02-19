import { get, post, put, patch, del } from './client';

export interface CourseRating {
  id: string;
  courseId: string;
  studentId: string;
  rating: number;
  reviewText?: string;
  contentQuality?: number;
  clarity?: number;
  practicalValue?: number;
  overallSatisfaction?: number;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
  student?: {
    id: string;
    fullName?: string;
    email: string;
  };
}

export interface InstructorRating {
  id: string;
  instructorId: string;
  studentId: string;
  rating: number;
  reviewText?: string;
  teachingClarity?: number;
  communication?: number;
  knowledge?: number;
  supportiveness?: number;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
  student?: {
    id: string;
    fullName?: string;
    email: string;
  };
}

export interface RatingStats {
  average: number;
  count: number;
  distribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

export interface CreateCourseRatingDto {
  rating: number;
  reviewText?: string;
  contentQuality?: number;
  clarity?: number;
  practicalValue?: number;
  overallSatisfaction?: number;
}

export interface UpdateCourseRatingDto {
  rating?: number;
  reviewText?: string;
  contentQuality?: number;
  clarity?: number;
  practicalValue?: number;
  overallSatisfaction?: number;
}

export interface CreateInstructorRatingDto {
  rating: number;
  reviewText?: string;
  teachingClarity?: number;
  communication?: number;
  knowledge?: number;
  supportiveness?: number;
}

export interface UpdateInstructorRatingDto {
  rating?: number;
  reviewText?: string;
  teachingClarity?: number;
  communication?: number;
  knowledge?: number;
  supportiveness?: number;
}

// ========== COURSE RATINGS ==========

export async function createCourseRating(
  courseId: string,
  data: CreateCourseRatingDto,
): Promise<CourseRating> {
  return post<CourseRating, CreateCourseRatingDto>(`/ratings/courses/${courseId}`, data);
}

export async function updateCourseRating(
  courseId: string,
  data: UpdateCourseRatingDto,
): Promise<CourseRating> {
  return put<CourseRating, UpdateCourseRatingDto>(`/ratings/courses/${courseId}`, data);
}

export async function getCourseRatings(
  courseId: string,
  options?: {
    page?: number;
    limit?: number;
    sortBy?: 'newest' | 'highest' | 'lowest';
  },
): Promise<{
  ratings: CourseRating[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const params = new URLSearchParams();
  if (options?.page) params.append('page', options.page.toString());
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.sortBy) params.append('sortBy', options.sortBy);

  return get<{
    ratings: CourseRating[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(
    `/ratings/courses/${courseId}?${params.toString()}`,
  );
}

export async function getCourseRatingStats(
  courseId: string,
): Promise<RatingStats> {
  return get<RatingStats>(`/ratings/courses/${courseId}/stats`);
}

export async function getMyCourseRating(
  courseId: string,
): Promise<CourseRating | null> {
  try {
    const rating = await get<CourseRating>(`/ratings/courses/${courseId}/my-rating`);
    return rating || null;
  } catch (error: any) {
    // 404 means no rating exists yet, which is fine
    if (error?.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

// ========== INSTRUCTOR RATINGS ==========

export async function createInstructorRating(
  instructorId: string,
  data: CreateInstructorRatingDto,
): Promise<InstructorRating> {
  return post<InstructorRating, CreateInstructorRatingDto>(`/ratings/instructors/${instructorId}`, data);
}

export async function updateInstructorRating(
  instructorId: string,
  data: UpdateInstructorRatingDto,
): Promise<InstructorRating> {
  return put<InstructorRating, UpdateInstructorRatingDto>(`/ratings/instructors/${instructorId}`, data);
}

export async function getInstructorRatings(
  instructorId: string,
  options?: {
    page?: number;
    limit?: number;
    sortBy?: 'newest' | 'highest' | 'lowest';
  },
): Promise<{
  ratings: InstructorRating[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const params = new URLSearchParams();
  if (options?.page) params.append('page', options.page.toString());
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.sortBy) params.append('sortBy', options.sortBy);

  return get<{
    ratings: InstructorRating[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(
    `/ratings/instructors/${instructorId}?${params.toString()}`,
  );
}

export async function getInstructorRatingStats(
  instructorId: string,
): Promise<RatingStats> {
  return get<RatingStats>(`/ratings/instructors/${instructorId}/stats`);
}

// Optional helper: get current student's instructor rating (if any)
export async function getMyInstructorRating(
  instructorId: string,
): Promise<InstructorRating | null> {
  try {
    const rating = await get<InstructorRating>(`/ratings/instructors/${instructorId}/my-rating`);
    return rating || null;
  } catch (error: any) {
    // 404 means no rating exists yet, which is fine
    if (error?.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

// ========== ADMIN RATING MODERATION ==========

export interface AdminRatingsQuery {
  page?: number;
  limit?: number;
  sortBy?: 'newest' | 'highest' | 'lowest';
}

export async function adminGetCourseRatings(
  courseId?: string,
  options?: AdminRatingsQuery,
): Promise<{
  ratings: CourseRating[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const params = new URLSearchParams();
  if (options?.page) params.append('page', options.page.toString());
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.sortBy) params.append('sortBy', options.sortBy);
  if (courseId) params.append('courseId', courseId);

  const queryString = params.toString();
  const url = queryString
    ? `/admin/ratings/courses?${queryString}`
    : '/admin/ratings/courses';

  return get<{
    ratings: CourseRating[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(url);
}

export async function adminToggleCourseRatingVisibility(
  ratingId: string,
  isHidden: boolean,
): Promise<CourseRating> {
  return patch<CourseRating, { isHidden: boolean }>(`/admin/ratings/courses/${ratingId}/visibility`, { isHidden });
}

export async function adminDeleteCourseRating(
  ratingId: string,
): Promise<{ message: string }> {
  return del<{ message: string }>(`/admin/ratings/courses/${ratingId}`);
}

export async function adminGetInstructorRatings(
  instructorId?: string,
  options?: AdminRatingsQuery,
): Promise<{
  ratings: InstructorRating[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const params = new URLSearchParams();
  if (options?.page) params.append('page', options.page.toString());
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.sortBy) params.append('sortBy', options.sortBy);
  if (instructorId) params.append('instructorId', instructorId);

  const queryString = params.toString();
  const url = queryString
    ? `/admin/ratings/instructors?${queryString}`
    : '/admin/ratings/instructors';

  return get<{
    ratings: InstructorRating[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(url);
}

export async function adminToggleInstructorRatingVisibility(
  ratingId: string,
  isHidden: boolean,
): Promise<InstructorRating> {
  return patch<InstructorRating, { isHidden: boolean }>(`/admin/ratings/instructors/${ratingId}/visibility`, {
    isHidden,
  });
}

export async function adminDeleteInstructorRating(
  ratingId: string,
): Promise<{ message: string }> {
  return del<{ message: string }>(`/admin/ratings/instructors/${ratingId}`);
}
