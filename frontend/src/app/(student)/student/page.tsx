'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  studentDashboardApi,
  type StudentDashboardData,
  type ContinueLearning,
  type CourseCard,
  type LearningReminder,
  type DashboardNotification,
} from '@/lib/api/student-dashboard';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { CourseThumbnail } from '@/components/course-thumbnail';
import { CourseQuizModal } from '@/components/student/course-quiz-modal';

export default function StudentDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const [dashboardData, setDashboardData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quizModal, setQuizModal] = useState<{ courseId: string; courseTitle: string } | null>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'student') {
      void fetchDashboardData();
    } else if (!authLoading && user?.role !== 'student') {
      router.push('/');
    }
  }, [user, authLoading]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await studentDashboardApi.getDashboard();
      setDashboardData(data);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
      const errorMessage =
        err instanceof Error ? err.message : t('panel.failedToLoadDashboard');
      setError(errorMessage);
      if (!errorMessage.includes('401') && !errorMessage.includes('Session expired')) {
        toast.error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-center">
          <div className="mb-4 text-4xl">📚</div>
          <p className="text-slate-600 dark:text-slate-400">{t('panel.loadingYourDashboard')}</p>
        </div>
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center dark:border-red-800 dark:bg-red-900/20">
        <p className="text-red-600 dark:text-red-400">
          {error || t('panel.failedToLoadDashboard')}
        </p>
        <button
          onClick={fetchDashboardData}
          className="mt-4 rounded-md bg-red-600 px-4 py-2 text-white hover:bg-red-700"
        >
          {t('panel.retry')}
        </button>
      </div>
    );
  }

  const {
    continueLearning,
    myCourses,
    progressAchievements,
    learningReminders,
    notifications,
  } = dashboardData;

  const getResumeUrl = (item: ContinueLearning) => {
    if (item.lastLessonId) {
      return `/student/courses/${item.courseId}/lessons/${item.lastLessonId}`;
    }
    return `/student/courses/${item.courseId}/sections`;
  };

  const getCourseActionUrl = (course: CourseCard) => {
    if (course.status === 'completed') {
      return `/student/courses/${course.courseId}/sections`;
    }
    return `/student/courses/${course.courseId}/sections`;
  };

  const getCourseActionText = (course: CourseCard) => {
    if (course.status === 'completed') return t('panel.review');
    if (course.status === 'in_progress') return t('panel.resume');
    return t('panel.start');
  };

  const displayName = user?.fullName || user?.email?.split('@')[0] || '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
          {t('panel.studentWelcome', { name: displayName })}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 sm:mt-2 sm:text-base">
          {t('panel.studentSubtitle')}
        </p>
      </div>

      {/* Continue Learning Section */}
      {continueLearning ? (
        <div className="rounded-lg border border-slate-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 shadow-sm dark:border-slate-800 dark:from-emerald-900/20 dark:to-teal-900/20 sm:p-6">
          <div>
            <div className="flex-1">
              <h2 className="mb-2 text-base font-semibold text-slate-900 dark:text-slate-50 sm:text-lg">
                {t('panel.continueLearning')}
              </h2>
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                <CourseThumbnail
                  src={continueLearning.courseThumbnail}
                  alt={continueLearning.courseTitle}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 sm:text-lg">
                    {continueLearning.courseTitle}
                  </h3>
                  {continueLearning.lastLessonTitle && (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {t('panel.lastLesson')}: {continueLearning.lastLessonTitle}
                    </p>
                  )}
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="text-slate-600 dark:text-slate-400">{t('panel.progress')}</span>
                      <span className="font-medium text-slate-900 dark:text-slate-50">
                        {continueLearning.progress}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${continueLearning.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <Link
                href={getResumeUrl(continueLearning)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-6 py-3 font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 sm:w-auto"
              >
                <span>▶</span>
                <span>{continueLearning.hasProgress ? t('panel.resumeLearning') : t('panel.startLearning')}</span>
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="mb-4 text-6xl">🎓</div>
          <h2 className="mb-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.readyToStart')}
          </h2>
          <p className="mb-4 text-slate-600 dark:text-slate-400">
            {t('panel.exploreBeginJourney')}
          </p>
          <Link
            href="/student/explore"
            className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-6 py-3 font-medium text-white transition-colors hover:bg-emerald-700"
          >
            {t('panel.exploreCourses')}
          </Link>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* My Courses - Takes 2 columns */}
        <div className="lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
              {t('panel.myCourses')}
            </h2>

            {/* In Progress */}
            {myCourses.inProgress.length > 0 && (
              <div className="mb-6">
                <h3 className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.inProgress')} ({myCourses.inProgress.length})
                </h3>
                <div className="space-y-3">
                  {myCourses.inProgress.map((course) => (
                    <CourseCardComponent key={course.courseId} course={course} getCourseActionText={getCourseActionText} onOpenQuiz={(course) => setQuizModal({ courseId: course.courseId, courseTitle: course.courseTitle })} />
                  ))}
                </div>
              </div>
            )}

            {/* Not Started */}
            {myCourses.notStarted.length > 0 && (
              <div className="mb-6">
                <h3 className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.notStarted')} ({myCourses.notStarted.length})
                </h3>
                <div className="space-y-3">
                  {myCourses.notStarted.map((course) => (
                    <CourseCardComponent key={course.courseId} course={course} getCourseActionText={getCourseActionText} onOpenQuiz={(course) => setQuizModal({ courseId: course.courseId, courseTitle: course.courseTitle })} />
                  ))}
                </div>
              </div>
            )}

            {/* Completed */}
            {myCourses.completed.length > 0 && (
              <div>
                <h3 className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.completed')} ({myCourses.completed.length})
                </h3>
                <div className="space-y-3">
                  {myCourses.completed.map((course) => (
                    <CourseCardComponent key={course.courseId} course={course} getCourseActionText={getCourseActionText} onOpenQuiz={(course) => setQuizModal({ courseId: course.courseId, courseTitle: course.courseTitle })} />
                  ))}
                </div>
              </div>
            )}

            {myCourses.inProgress.length === 0 &&
              myCourses.notStarted.length === 0 &&
              myCourses.completed.length === 0 && (
                <div className="py-8 text-center">
                  <div className="mb-4 text-4xl">📚</div>
                  <p className="text-slate-600 dark:text-slate-400">
                    {t('panel.noEnrolledYet')}
                  </p>
                  <Link
                    href="/student/explore"
                    className="mt-4 inline-block text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                  >
                    {t('panel.browseCourses')}
                  </Link>
                </div>
              )}
          </div>
        </div>

        {/* Sidebar - Progress, Reminders, Notifications */}
        <div className="space-y-6">
          {/* Progress & Achievements */}
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
              {t('panel.progressAchievements')}
            </h2>
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">
                    {t('panel.overallCompletion')}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-50">
                    {progressAchievements.overallCompletionPercent}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{
                      width: `${progressAchievements.overallCompletionPercent}%`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 sm:gap-4">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800 sm:p-3">
                  <div className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
                    {progressAchievements.completedCoursesCount}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {t('panel.coursesCompleted')}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                    {progressAchievements.certificatesEarned}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {t('panel.certificates')}
                  </div>
                </div>
              </div>

              {progressAchievements.totalLessonsEnrolled > 0 && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <div className="mb-1 text-sm font-medium text-slate-900 dark:text-slate-50">
                    {t('panel.lessonsProgress')}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {progressAchievements.totalLessonsCompleted} of{' '}
                    {progressAchievements.totalLessonsEnrolled} {t('panel.lessonsCompleted')}
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full bg-blue-500 transition-all"
                      style={{
                        width: `${
                          (progressAchievements.totalLessonsCompleted /
                            progressAchievements.totalLessonsEnrolled) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Learning Reminders */}
          {learningReminders.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
                {t('panel.learningReminders')}
              </h2>
              <div className="space-y-3">
                {learningReminders.slice(0, 3).map((reminder) => (
                  <div
                    key={reminder.courseId}
                    className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-900/20"
                  >
                    <div className="mb-1 text-sm font-medium text-slate-900 dark:text-slate-50">
                      {reminder.courseTitle}
                    </div>
                    <div className="mb-2 text-xs text-slate-600 dark:text-slate-400">
                      {reminder.message}
                    </div>
                    {reminder.nextLessonTitle && (
                      <Link
                        href={`/student/courses/${reminder.courseId}/sections`}
                        className="text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                      >
                        {t('panel.continueLink')}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notifications */}
          {notifications.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
                {t('panel.notifications')}
              </h2>
              <div className="space-y-3">
                {notifications.slice(0, 5).map((notification) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <CourseQuizModal
        courseId={quizModal?.courseId ?? ''}
        courseTitle={quizModal?.courseTitle}
        open={!!quizModal}
        onClose={() => setQuizModal(null)}
        onSubmitted={() => {
          setQuizModal(null);
          void fetchDashboardData();
        }}
      />
    </div>
  );
}

function CourseCardComponent({
  course,
  getCourseActionText,
  onOpenQuiz,
}: {
  course: CourseCard;
  getCourseActionText: (course: CourseCard) => string;
  onOpenQuiz?: (course: CourseCard) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
      <Link href={getCourseActionUrl(course)} className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <CourseThumbnail
          src={course.courseThumbnail}
          alt={course.courseTitle}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-medium text-slate-900 dark:text-slate-50 sm:text-base">
            {course.courseTitle}
          </h4>
          <div className="mt-1">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">{t('panel.progress')}</span>
              <span className="font-medium text-slate-900 dark:text-slate-50">
                {course.progress}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${course.progress}%` }}
              />
            </div>
          </div>
        </div>
      </Link>
      <div className="flex shrink-0 items-center gap-2">
        {course.canTakeQuiz && course.courseId && (onOpenQuiz ? (
          <button
            type="button"
            onClick={() => onOpenQuiz(course)}
            className="rounded-md bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-800/40"
          >
            {t('panel.quiz', 'Quiz')}
          </button>
        ) : (
          <Link
            href={`/student/courses/${course.courseId}/quiz`}
            className="rounded-md bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:hover:bg-amber-800/40"
          >
            {t('panel.quiz', 'Quiz')}
          </Link>
        ))}
        <Link
          href={getCourseActionUrl(course)}
          className="rounded-md bg-emerald-100 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
        >
          {getCourseActionText(course)}
        </Link>
      </div>
    </div>
  );
}

function NotificationItem({
  notification,
}: {
  notification: DashboardNotification;
}) {
  const getIcon = () => {
    switch (notification.type) {
      case 'announcement':
        return '📢';
      case 'new_lesson':
        return '📚';
      case 'instructor_reply':
        return '💬';
      case 'system':
        return '🔔';
      default:
        return '📬';
    }
  };

  return (
    <div
      className={`rounded-md border p-3 ${
        notification.isRead
          ? 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
          : 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20'
      }`}
    >
      <div className="flex items-start gap-2">
        <span className="text-lg">{getIcon()}</span>
        <div className="flex-1">
          <div className="text-sm font-medium text-slate-900 dark:text-slate-50">
            {notification.title}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {notification.message}
          </div>
          {notification.courseTitle && (
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              {notification.courseTitle}
            </div>
          )}
          <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {formatDistanceToNow(new Date(notification.timestamp), { addSuffix: true })}
          </div>
        </div>
      </div>
    </div>
  );
}

function getCourseActionUrl(course: CourseCard) {
  return `/student/courses/${course.courseId}/sections`;
}
