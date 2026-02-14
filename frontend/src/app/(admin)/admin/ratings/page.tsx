'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  adminGetCourseRatings,
  adminGetInstructorRatings,
  adminToggleCourseRatingVisibility,
  adminToggleInstructorRatingVisibility,
  adminDeleteCourseRating,
  adminDeleteInstructorRating,
  type CourseRating,
  type InstructorRating,
} from '@/lib/api/ratings';
import { coursesApi, type Course } from '@/lib/api/courses';
import { usersApi, type AdminUser } from '@/lib/api/users';
import { StarRating } from '@/components/rating/star-rating';
import { toast } from 'sonner';

type Tab = 'courses' | 'instructors';

export default function AdminRatingsPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>('courses');

  // Shared filters
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>('');

  // Data
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<AdminUser[]>([]);

  const [courseRatings, setCourseRatings] = useState<CourseRating[]>([]);
  const [coursePage, setCoursePage] = useState(1);
  const [courseTotalPages, setCourseTotalPages] = useState(1);

  const [instructorRatings, setInstructorRatings] = useState<InstructorRating[]>([]);
  const [instructorPage, setInstructorPage] = useState(1);
  const [instructorTotalPages, setInstructorTotalPages] = useState(1);

  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (
      !authLoading &&
      (user?.role === 'admin' || user?.role === 'super_admin')
    ) {
      void loadReferenceData();
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (!authLoading && (user?.role === 'admin' || user?.role === 'super_admin')) {
      if (activeTab === 'courses') {
        void loadCourseRatings();
      }
      if (activeTab === 'instructors') {
        void loadInstructorRatings();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedCourseId, selectedInstructorId, coursePage, instructorPage]);

  const loadReferenceData = async () => {
    try {
      const [coursesData, usersData] = await Promise.all([
        coursesApi.getAll(),
        usersApi.getAll(),
      ]);
      setCourses(coursesData);

      const instructorsOnly = usersData.filter(
        (u) => u.role === 'instructor',
      );
      setInstructors(instructorsOnly);
    } catch (err) {
      console.error('Failed to load reference data for ratings moderation:', err);
      toast.error('Failed to load courses/instructors');
    }
  };

  const loadCourseRatings = async () => {
    try {
      setLoading(true);
      const data = await adminGetCourseRatings(
        selectedCourseId || undefined,
        {
        page: coursePage,
        limit: 20,
        sortBy: 'newest',
        },
      );
      setCourseRatings(data.ratings);
      setCourseTotalPages(data.pagination.totalPages || 1);
    } catch (err) {
      console.error('Failed to load course ratings:', err);
      toast.error('Failed to load course ratings');
    } finally {
      setLoading(false);
    }
  };

  const loadInstructorRatings = async () => {
    try {
      setLoading(true);
      const data = await adminGetInstructorRatings(
        selectedInstructorId || undefined,
        {
          page: instructorPage,
          limit: 20,
          sortBy: 'newest',
        },
      );
      setInstructorRatings(data.ratings);
      setInstructorTotalPages(data.pagination.totalPages || 1);
    } catch (err) {
      console.error('Failed to load instructor ratings:', err);
      toast.error('Failed to load instructor ratings');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleCourseVisibility = async (rating: CourseRating) => {
    try {
      setUpdatingId(rating.id);
      const updated = await adminToggleCourseRatingVisibility(
        rating.id,
        !rating.isHidden,
      );
      setCourseRatings((prev) =>
        prev.map((r) => (r.id === rating.id ? updated : r)),
      );
      toast.success(
        updated.isHidden ? 'Course rating hidden' : 'Course rating is now visible',
      );
    } catch (err) {
      console.error('Failed to toggle course rating visibility:', err);
      toast.error('Failed to update rating visibility');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteCourseRating = async (rating: CourseRating) => {
    if (!confirm('Delete this course rating permanently?')) return;
    try {
      setUpdatingId(rating.id);
      await adminDeleteCourseRating(rating.id);
      setCourseRatings((prev) => prev.filter((r) => r.id !== rating.id));
      toast.success('Course rating deleted');
    } catch (err) {
      console.error('Failed to delete course rating:', err);
      toast.error('Failed to delete course rating');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleInstructorVisibility = async (rating: InstructorRating) => {
    try {
      setUpdatingId(rating.id);
      const updated = await adminToggleInstructorRatingVisibility(
        rating.id,
        !rating.isHidden,
      );
      setInstructorRatings((prev) =>
        prev.map((r) => (r.id === rating.id ? updated : r)),
      );
      toast.success(
        updated.isHidden
          ? 'Instructor rating hidden'
          : 'Instructor rating is now visible',
      );
    } catch (err) {
      console.error('Failed to toggle instructor rating visibility:', err);
      toast.error('Failed to update rating visibility');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteInstructorRating = async (rating: InstructorRating) => {
    if (!confirm('Delete this instructor rating permanently?')) return;
    try {
      setUpdatingId(rating.id);
      await adminDeleteInstructorRating(rating.id);
      setInstructorRatings((prev) => prev.filter((r) => r.id !== rating.id));
      toast.success('Instructor rating deleted');
    } catch (err) {
      console.error('Failed to delete instructor rating:', err);
      toast.error('Failed to delete instructor rating');
    } finally {
      setUpdatingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="text-center text-slate-600 dark:text-slate-400">
          Loading...
        </div>
      </div>
    );
  }

  if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-slate-600 dark:text-slate-400">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          Ratings Moderation
        </h1>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setActiveTab('courses')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            activeTab === 'courses'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          Course Ratings
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('instructors')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            activeTab === 'instructors'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          Instructor Ratings
        </button>
      </div>

      {/* Filters */}
      {activeTab === 'courses' && (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Course (optional filter)
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setCoursePage(1);
              }}
              className="min-w-[240px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">All courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {activeTab === 'instructors' && (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Instructor (optional filter)
            </label>
            <select
              value={selectedInstructorId}
              onChange={(e) => {
                setSelectedInstructorId(e.target.value);
                setInstructorPage(1);
              }}
              className="min-w-[240px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">All instructors</option>
              {instructors.map((instructor) => (
                <option key={instructor.id} value={instructor.id}>
                  {instructor.fullName || instructor.email}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Course Ratings Table */}
      {activeTab === 'courses' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {loading ? (
            <div className="py-8 text-center text-slate-600 dark:text-slate-400">
              Loading course ratings...
            </div>
          ) : courseRatings.length === 0 ? (
            <div className="py-8 text-center text-slate-600 dark:text-slate-400">
              No ratings found.
            </div>
          ) : (
            <div className="space-y-3">
              {courseRatings.map((rating) => (
                <div
                  key={rating.id}
                  className="flex items-start justify-between rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60"
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StarRating
                        rating={Number(rating.rating)}
                        readonly
                        size="sm"
                      />
                      <span className="text-slate-900 dark:text-slate-50 font-medium">
                        {Number(rating.rating).toFixed(1)}
                      </span>
                      {rating.isHidden && (
                        <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-900/40 dark:text-red-300">
                          Hidden
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-500">
                      {new Date(rating.createdAt).toLocaleString()}
                    </div>
                    {rating.student && (
                      <div className="text-slate-600 dark:text-slate-400">
                        {rating.student.fullName || rating.student.email}
                      </div>
                    )}
                    {'course' in rating && (rating as any).course && (
                      <div className="text-xs text-slate-500 dark:text-slate-500">
                        Course: {(rating as any).course.title}
                      </div>
                    )}
                    {rating.reviewText && (
                      <div className="text-slate-700 dark:text-slate-300">
                        {rating.reviewText}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={updatingId === rating.id}
                      onClick={() => void handleToggleCourseVisibility(rating)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {rating.isHidden ? 'Unhide' : 'Hide'}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === rating.id}
                      onClick={() => void handleDeleteCourseRating(rating)}
                      className="rounded-md border border-red-300 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {courseTotalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                onClick={() => setCoursePage((p) => Math.max(1, p - 1))}
                disabled={coursePage === 1}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
              >
                Previous
              </button>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Page {coursePage} of {courseTotalPages}
              </span>
              <button
                onClick={() =>
                  setCoursePage((p) => Math.min(courseTotalPages, p + 1))
                }
                disabled={coursePage === courseTotalPages}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Instructor Ratings Table */}
      {activeTab === 'instructors' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {loading ? (
            <div className="py-8 text-center text-slate-600 dark:text-slate-400">
              Loading instructor ratings...
            </div>
          ) : instructorRatings.length === 0 ? (
            <div className="py-8 text-center text-slate-600 dark:text-slate-400">
              No ratings found.
            </div>
          ) : (
            <div className="space-y-3">
              {instructorRatings.map((rating) => (
                <div
                  key={rating.id}
                  className="flex items-start justify-between rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60"
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StarRating
                        rating={Number(rating.rating)}
                        readonly
                        size="sm"
                      />
                      <span className="text-slate-900 dark:text-slate-50 font-medium">
                        {Number(rating.rating).toFixed(1)}
                      </span>
                      {rating.isHidden && (
                        <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-900/40 dark:text-red-300">
                          Hidden
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-500">
                      {new Date(rating.createdAt).toLocaleString()}
                    </div>
                    {rating.student && (
                      <div className="text-slate-600 dark:text-slate-400">
                        {rating.student.fullName || rating.student.email}
                      </div>
                    )}
                    {'instructor' in rating && (rating as any).instructor && (
                      <div className="text-xs text-slate-500 dark:text-slate-500">
                        Instructor:{' '}
                        {(rating as any).instructor.fullName ||
                          (rating as any).instructor.email}
                      </div>
                    )}
                    {rating.reviewText && (
                      <div className="text-slate-700 dark:text-slate-300">
                        {rating.reviewText}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={updatingId === rating.id}
                      onClick={() => void handleToggleInstructorVisibility(rating)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {rating.isHidden ? 'Unhide' : 'Hide'}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === rating.id}
                      onClick={() => void handleDeleteInstructorRating(rating)}
                      className="rounded-md border border-red-300 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {instructorTotalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                onClick={() => setInstructorPage((p) => Math.max(1, p - 1))}
                disabled={instructorPage === 1}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
              >
                Previous
              </button>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Page {instructorPage} of {instructorTotalPages}
              </span>
              <button
                onClick={() =>
                  setInstructorPage((p) => Math.min(instructorTotalPages, p + 1))
                }
                disabled={instructorPage === instructorTotalPages}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

