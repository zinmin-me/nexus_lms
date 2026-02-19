'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { coursesApi, type Course } from '@/lib/api/courses';
import {
  categoriesApi,
  type Category,
} from '@/lib/api/categories';
import { sectionsApi } from '@/lib/api/sections';
import { useAuth } from '@/contexts/auth-context';
import { API_BASE_URL } from '@/lib/api/api';
import { toast } from 'sonner';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';
import {
  coursePublishRequestsApi,
  type CoursePublishRequest,
  PublishRequestStatus,
} from '@/lib/api/course-publish-requests';
import { useTranslation } from 'react-i18next';
import { StarRating } from '@/components/rating/star-rating';
import { QuizGeneratorModal } from '@/components/instructor/quiz-generator-modal';
import { ManualQuizModal } from '@/components/instructor/manual-quiz-modal';
import { quizApi } from '@/lib/api/quiz';

type CourseStatus = 'draft' | 'published' | 'archived';

export default function InstructorCoursesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const searchParams = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [courseSectionCounts, setCourseSectionCounts] = useState<Record<string, number>>({});
  const [publishRequests, setPublishRequests] = useState<Record<string, CoursePublishRequest>>({});
  const [statusTab, setStatusTab] = useState<'all' | 'published' | 'draft'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestingPublish, setRequestingPublish] = useState<string | null>(null);
  const [quizModalCourse, setQuizModalCourse] = useState<Course | null>(null);
  const [manualQuizCourse, setManualQuizCourse] = useState<Course | null>(null);
  const [courseHasQuiz, setCourseHasQuiz] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor') {
      void fetchData();
    }
  }, [user, authLoading]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [coursesData, categoriesData] = await Promise.all([
        coursesApi.getAll(),
        categoriesApi.getAll(),
      ]);
      // Filter to only show courses where the user is the instructor
      const myCourses = coursesData.filter(
        (course) => course.instructor.id === user?.id,
      );
      setCourses(myCourses);
      setCategories(categoriesData);

      // Fetch section counts for each course
      const sectionCounts: Record<string, number> = {};
      await Promise.all(
        myCourses.map(async (course) => {
          try {
            const sections = await sectionsApi.getInstructorSections(course.id);
            sectionCounts[course.id] = sections.length;
          } catch {
            sectionCounts[course.id] = 0;
          }
        }),
      );
      setCourseSectionCounts(sectionCounts);

      // Fetch publish requests for each course
      const requestsMap: Record<string, CoursePublishRequest> = {};
      await Promise.all(
        myCourses.map(async (course) => {
          try {
            const request = await coursePublishRequestsApi.getRequestByCourse(course.id);
            if (request) {
              requestsMap[course.id] = request;
            }
          } catch {
            // Ignore errors
          }
        }),
      );
      setPublishRequests(requestsMap);

      // Which published courses already have a course quiz (hide Generate Quiz for those)
      const quizMap: Record<string, boolean> = {};
      await Promise.all(
        myCourses
          .filter((c) => c.status === 'published')
          .map(async (course) => {
            try {
              const res = await quizApi.getByCourse(course.id);
              quizMap[course.id] = !!res.quiz;
            } catch {
              quizMap[course.id] = false;
            }
          }),
      );
      setCourseHasQuiz(quizMap);

      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to load courses';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Silent refetch: updates data without showing loading spinner
  const refreshData = useCallback(async () => {
    if (!user || user.role !== 'instructor') return;
    try {
      const [coursesData] = await Promise.all([
        coursesApi.getAll(),
      ]);
      const myCourses = coursesData.filter(
        (course) => course.instructor.id === user?.id,
      );
      setCourses(myCourses);

      // Refresh publish requests
      const requestsMap: Record<string, CoursePublishRequest> = {};
      await Promise.all(
        myCourses.map(async (course) => {
          try {
            const request = await coursePublishRequestsApi.getRequestByCourse(course.id);
            if (request) {
              requestsMap[course.id] = request;
            }
          } catch {
            // Ignore errors
          }
        }),
      );
      setPublishRequests(requestsMap);

      // Refresh quiz status for published courses
      const quizMap: Record<string, boolean> = {};
      await Promise.all(
        myCourses
          .filter((c) => c.status === 'published')
          .map(async (course) => {
            try {
              const res = await quizApi.getByCourse(course.id);
              quizMap[course.id] = !!res.quiz;
            } catch {
              quizMap[course.id] = false;
            }
          }),
      );
      setCourseHasQuiz(quizMap);
    } catch {
      // Silent refresh — don't show errors
    }
  }, [user]);

  // Poll every 30 seconds for status changes
  useEffect(() => {
    if (authLoading || !user || user.role !== 'instructor' || loading) return;
    const interval = setInterval(() => {
      void refreshData();
    }, 30000);
    return () => clearInterval(interval);
  }, [authLoading, user, loading, refreshData]);

  // Refetch when tab comes back into focus
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && user?.role === 'instructor') {
        void refreshData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [user, refreshData]);

  const handleCreateCourse = () => {
    router.push('/instructor/courses/new');
  };

  const handleEditCourse = (course: Course) => {
    router.push(`/instructor/courses/${course.id}/edit`);
  };


  const handleRequestPublish = async (courseId: string) => {
    try {
      setRequestingPublish(courseId);
      const request = await coursePublishRequestsApi.createRequest(courseId);
      setPublishRequests((prev) => ({
        ...prev,
        [courseId]: request,
      }));
      toast.success('Publish request submitted! Waiting for admin approval.');
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to submit publish request';
      toast.error(errorMessage);
    } finally {
      setRequestingPublish(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        Loading courses...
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

  if (!user || user.role !== 'instructor') {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        Access Denied: Only instructors can view this page.
      </div>
    );
  }

  const publishedCourses = courses.filter((c) => c.status === 'published');
  const draftCourses = courses.filter((c) => c.status === 'draft');

  const filteredCourses =
    statusTab === 'all'
      ? courses
      : courses.filter((c) => c.status === statusTab);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
            {t('panel.instructorMyCourses')}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            {t('panel.instructorManageCoursesDesc')}
          </p>
        </div>
        <Link
          href="/instructor/courses/new"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {t('panel.instructorCreateCourse')}
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.instructorTotalCourses')}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            {courses.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.published')}</p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400">
            {publishedCourses.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('panel.draft')}</p>
          <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {draftCourses.length}
          </p>
        </div>
      </div>

      {/* Tabs: All, Published, Draft */}
      <div className="mb-4 inline-flex rounded-md border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setStatusTab('all')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${statusTab === 'all'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
        >
          {t('panel.coursesTabAll')}
        </button>
        <button
          type="button"
          onClick={() => setStatusTab('published')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${statusTab === 'published'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
        >
          {t('panel.published')}
        </button>
        <button
          type="button"
          onClick={() => setStatusTab('draft')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${statusTab === 'draft'
              ? 'bg-white text-slate-900 shadow dark:bg-slate-800 dark:text-slate-50'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
        >
          {t('panel.draft')}
        </button>
      </div>

      {filteredCourses.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-4 text-slate-600 dark:text-slate-400">
            {statusTab === 'all'
              ? t('panel.instructorNoCoursesYet')
              : statusTab === 'published'
                ? t('panel.noPublishedCourses')
                : t('panel.noDraftCourses')}
          </p>
          {statusTab === 'all' && (
            <Link
              href="/instructor/courses/new"
              className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t('panel.instructorCreateFirstCourse')}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => (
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
                {/* Status Badge */}
                <div className="absolute right-3 top-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${course.status === 'published'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : course.status === 'archived'
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                      }`}
                  >
                    {course.status.charAt(0).toUpperCase() +
                      course.status.slice(1)}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex items-start gap-2">
                  <h3 className="line-clamp-2 flex-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {course.title}
                  </h3>
                  {course.aiGenerated && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                      <svg
                        className="h-3 w-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                        />
                      </svg>
                      AI
                    </span>
                  )}
                </div>
                {course.shortDescription && (
                  <p className="mb-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {course.shortDescription}
                  </p>
                )}

                {/* Course Meta */}
                <div className="mb-4 flex-1 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  {course.category && (
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t('panel.instructorCategory')}</span>
                      <span>{course.category.name}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-4">
                    {course.price !== undefined && (
                      <div className="flex items-center gap-1">
                        <span className="font-medium">{t('panel.instructorPrice')}</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-50">
                          {formatCurrency(course.price, currency, precision)}
                        </span>
                      </div>
                    )}
                    {course.durationMinutes > 0 && (
                      <div className="flex items-center gap-1">
                        <span className="font-medium">{t('panel.instructorDuration')}</span>
                        <span>{course.durationMinutes} min</span>
                      </div>
                    )}
                    {course.rating != null && Number(course.rating) > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Rating:</span>
                        <div className="flex items-center gap-1">
                          <StarRating rating={Number(course.rating)} readonly size="sm" />
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {Number(course.rating).toFixed(1)}
                            {course.reviewCount > 0 && ` (${course.reviewCount})`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t('panel.instructorStudents')}</span>
                      <span>{course.studentCount || 0}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t('panel.instructorSections')}</span>
                      <span>{courseSectionCounts[course.id] || 0}</span>
                    </div>
                  </div>
                </div>

                {/* Publish Request Status */}
                {course.status === 'draft' && publishRequests[course.id] && (
                  <div className="mb-3 rounded-md border px-3 py-2 text-xs">
                    {publishRequests[course.id].status === PublishRequestStatus.PENDING && (
                      <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-300">
                        <span>⏳</span>
                        <span>{t('panel.instructorPublishRequestPending')}</span>
                      </div>
                    )}
                    {publishRequests[course.id].status === PublishRequestStatus.APPROVED && (
                      <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                        <span>✓</span>
                        <span>{t('panel.instructorPublishRequestApproved')}</span>
                      </div>
                    )}
                    {publishRequests[course.id].status === PublishRequestStatus.REJECTED && (
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
                          <span>✗</span>
                          <span>{t('panel.instructorPublishRequestRejected')}</span>
                        </div>
                        {publishRequests[course.id].rejectionReason && (
                          <p className="ml-5 text-slate-600 dark:text-slate-400">
                            {t('panel.instructorReason')} {publishRequests[course.id].rejectionReason}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <Link
                    href={`/instructor/courses/${course.id}/edit`}
                    className="flex flex-1 items-center justify-center rounded-md bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {t('panel.instructorEdit')}
                  </Link>
                  <Link
                    href={`/instructor/courses/${course.id}/sections`}
                    className="flex flex-1 items-center justify-center rounded-md bg-indigo-600 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
                  >
                    {t('panel.instructorSectionsButton')}
                  </Link>
                  {course.status === 'published' && (
                    <>
                      {courseHasQuiz[course.id] === true && (
                        <Link
                          href={`/instructor/courses/${course.id}/quiz-results`}
                          className="flex flex-1 items-center justify-center rounded-md bg-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                        >
                          Quiz Results
                        </Link>
                      )}
                      {courseHasQuiz[course.id] === false && (
                        <button
                          type="button"
                          onClick={() => setQuizModalCourse(course)}
                          className="flex flex-1 items-center justify-center rounded-md bg-amber-600 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-amber-700"
                        >
                          Generate Quiz
                        </button>
                      )}
                    </>
                  )}
                  {course.status === 'draft' &&
                    (!publishRequests[course.id] ||
                      publishRequests[course.id].status === PublishRequestStatus.REJECTED) && (
                      <button
                        onClick={() => void handleRequestPublish(course.id)}
                        disabled={requestingPublish === course.id}
                        className="flex flex-1 items-center justify-center rounded-md bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {requestingPublish === course.id ? t('panel.instructorRequesting') : t('panel.instructorRequestPublish')}
                      </button>
                    )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Course Quiz Generator Modal */}
      {quizModalCourse && (
        <QuizGeneratorModal
          courseId={quizModalCourse.id}
          courseTitle={quizModalCourse.title}
          onClose={() => setQuizModalCourse(null)}
          onSaved={() => void fetchData()}
          onManualCreate={() => {
            setQuizModalCourse(null);
            setManualQuizCourse(quizModalCourse);
          }}
        />
      )}
      {manualQuizCourse && (
        <ManualQuizModal
          courseId={manualQuizCourse.id}
          courseTitle={manualQuizCourse.title}
          onClose={() => setManualQuizCourse(null)}
          onSaved={() => void fetchData()}
        />
      )}
    </div>
  );
}
