'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { coursesApi, type Course } from '@/lib/api/courses';
import { enrollmentsApi, type Enrollment } from '@/lib/api/enrollments';
import { walletApi } from '@/lib/api/wallet';
import { API_BASE_URL } from '@/lib/api/api';
import Link from 'next/link';
import { toast } from 'sonner';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency, getCoursePrice } from '@/lib/utils/currency';
import { StarRating } from '@/components/rating/star-rating';
import { RichTextRenderer } from '@/components/editor/rich-text-renderer';
import { CourseRatingsSection } from '@/components/rating/course-ratings-section';

export default function StudentCourseDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation();
  const courseId = params.courseId as string;
  const { user, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency(); // This now uses user.preferredCurrency
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'student' && courseId) {
      void fetchData();
    }
  }, [user, authLoading, courseId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [courseData, enrollmentsData, walletData] = await Promise.all([
        coursesApi.getById(courseId),
        enrollmentsApi.getMyEnrollments(),
        walletApi.getAllBalances(),
      ]);
      setCourse(courseData);
      const courseEnrollment = enrollmentsData.find((e) => e.courseId === courseId);
      setEnrollment(courseEnrollment || null);
      // Get balance for student's preferred currency
      const studentCurrency = user?.preferredCurrency || 'USDT';
      setWalletBalance(walletData[studentCurrency] || 0);
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load course details';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async () => {
    if (!course || !user) return;

    // Get course price in student's preferred currency
    const studentCurrency = user.preferredCurrency || 'USDT';
    const coursePrice = getCoursePrice(course, studentCurrency);
    const priceValue = Number(coursePrice) || 0;

    if (priceValue > 0 && walletBalance !== null && walletBalance < priceValue) {
      toast.error(
        t('panel.studentInsufficientBalance', {
          amount: (priceValue - walletBalance).toFixed(studentCurrency === 'MMK' ? 0 : 2),
        }),
      );
      return;
    }

    setProcessing(true);
    try {
      await enrollmentsApi.purchase(course.id);
      toast.success('Successfully enrolled in course!');
      await fetchData(); // Refresh to get enrollment
      router.push(`/student/courses/${course.id}/sections`);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to enroll in course';
      toast.error(errorMessage);
    } finally {
      setProcessing(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading course details...
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {error || 'Course not found'}
      </div>
    );
  }

  if (!user || user.role !== 'student') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only students can view this page.
      </div>
    );
  }

  const isEnrolled = enrollment !== null;
  const isCompleted = enrollment?.status === 'completed' || (enrollment?.progress ?? 0) >= 100;

  return (
    <div className="space-y-6">
      {/* Course Header */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Thumbnail */}
        <div className="relative h-64 w-full overflow-hidden bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20">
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

        <div className="p-6">
          <h1 className="mb-3 text-3xl font-bold text-slate-900 dark:text-slate-50">
            {course.title}
          </h1>

          {/* Short Description */}
          {course.shortDescription && (
            <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              {course.shortDescription}
            </div>
          )}

          {/* Course Meta */}
          <div className="mb-6 space-y-3 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-medium">{t('panel.studentInstructor')}</span>
              <span>{course.instructor.fullName || course.instructor.email}</span>
            </div>
            {course.category && (
              <div className="flex items-center gap-2">
                <span className="font-medium">{t('panel.studentCategory')}</span>
                <span>{course.category.name}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-4">
              {course.durationMinutes > 0 && (
                <span>{course.durationMinutes} min</span>
              )}
              {course.rating != null && Number(course.rating) > 0 && (
                <div className="flex items-center gap-2">
                  <StarRating rating={Number(course.rating)} readonly size="sm" />
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    {Number(course.rating).toFixed(1)}
                    {course.reviewCount > 0 && ` (${course.reviewCount})`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            {isEnrolled ? (
              <Link
                href={`/student/courses/${course.id}/sections`}
                className="flex-1 rounded-md bg-emerald-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {t('panel.studentGoToCourse')}
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleEnroll}
                disabled={processing}
                className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {processing
                  ? t('panel.processing')
                  : (() => {
                      const coursePrice = getCoursePrice(course, currency);
                      return coursePrice !== undefined && Number(coursePrice) > 0;
                    })()
                    ? t('panel.studentEnroll')
                    : t('panel.studentEnrollFree')}
              </button>
            )}
            <Link
              href="/student/explore"
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('common.back')}
            </Link>
          </div>
        </div>
      </div>

      {/* Course Description */}
      {course.description && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.description')}
          </h2>
          <RichTextRenderer content={course.description} />
        </div>
      )}

      {/* Course Ratings - Only show rating form if enrolled and completed */}
      <CourseRatingsSection courseId={courseId} showRatingForm={isEnrolled && isCompleted} />
    </div>
  );
}
