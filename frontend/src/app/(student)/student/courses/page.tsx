'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { coursesApi, type Course } from '@/lib/api/courses';
import { enrollmentsApi, type Enrollment } from '@/lib/api/enrollments';
import { API_BASE_URL } from '@/lib/api/api';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { StarRating } from '@/components/rating/star-rating';

export default function StudentCoursesPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEnrolledCourses = useCallback(async () => {
    try {
      setLoading(true);
      const enrollmentsData = await enrollmentsApi.getMyEnrollments();
      setEnrollments(enrollmentsData);
      const coursePromises = enrollmentsData.map((enrollment) =>
        coursesApi.getById(enrollment.courseId).catch(() => null),
      );
      const courseResults = await Promise.all(coursePromises);
      const validCourses = courseResults.filter(
        (course): course is Course => course !== null,
      );
      setCourses(validCourses);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : t('panel.studentFailedToLoadEnrolledCourses');
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!authLoading && user?.role === 'student') {
      void fetchEnrolledCourses();
    }
  }, [user, authLoading, fetchEnrolledCourses]);

  useEffect(() => {
    if (!authLoading && user?.role === 'student') {
      void fetchEnrolledCourses();
    }
  }, [user, authLoading, fetchEnrolledCourses]);

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        {t('panel.studentLoadingYourCourses')}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Error: {error}
      </div>
    );
  }

  if (!user || user.role !== 'student') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {t('panel.studentAccessDenied')}
      </div>
    );
  }

  // Get enrollment info for each course
  const getEnrollmentInfo = (courseId: string) => {
    return enrollments.find((e) => e.courseId === courseId);
  };

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold text-slate-900 dark:text-slate-50">
        {t('panel.studentMyCourses')}
      </h1>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
        {t('panel.studentEnrolledCoursesProgress')}
      </p>
      {courses.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-2 text-slate-600 dark:text-slate-400">
            {t('panel.studentHaventEnrolled')}
          </p>
          <Link
            href="/student/explore"
            className="text-blue-600 hover:underline dark:text-blue-400"
          >
            {t('panel.studentExploreAvailableCourses')}
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const enrollment = getEnrollmentInfo(course.id);
            return (
              <div
                key={course.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Thumbnail */}
                <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20">
                  {course.thumbnailUrl ? (
                    <img
                      src={
                        course.thumbnailUrl.startsWith('http')
                          ? course.thumbnailUrl
                          : `${API_BASE_URL}${course.thumbnailUrl}`
                      }
                      alt={course.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <span className="text-6xl opacity-20">📚</span>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex flex-1 flex-col p-5">
                  <Link href={`/student/courses/${course.id}/sections`}>
                    <h3 className="mb-2 line-clamp-2 text-lg font-semibold text-slate-900 dark:text-slate-50 hover:text-blue-600 dark:hover:text-blue-400">
                      {course.title}
                    </h3>
                  </Link>
                  {course.shortDescription && (
                    <p className="mb-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {course.shortDescription}
                    </p>
                  )}

                  {/* Enrollment Progress */}
                  {enrollment && (
                    <div className="mb-3">
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <span>{t('panel.studentProgress')}</span>
                        <span className="font-semibold">{enrollment.progress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full bg-blue-600 transition-all dark:bg-blue-500"
                          style={{ width: `${enrollment.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Course Meta */}
                  <div className="mb-4 flex-1 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t('panel.studentInstructor')}</span>
                      <span>
                        {course.instructor.fullName || course.instructor.email}
                      </span>
                    </div>
                    {course.category && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{t('panel.studentCategory')}</span>
                        <span>{course.category.name}</span>
                      </div>
                    )}
                    {enrollment && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{t('panel.studentStatus')}</span>
                        <span className="capitalize">{enrollment.status}</span>
                      </div>
                    )}
                    {course.rating && course.reviewCount > 0 && (
                      <div className="flex items-center gap-2">
                        <StarRating rating={Number(course.rating)} readonly size="sm" />
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          {Number(course.rating).toFixed(1)} ({course.reviewCount})
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <Link
                      href={`/student/courses/${course.id}/sections`}
                      className="flex-1 rounded-md bg-blue-600 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      {t('panel.studentContinueLearning')}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

