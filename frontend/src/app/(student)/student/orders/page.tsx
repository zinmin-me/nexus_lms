'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { enrollmentsApi, type Enrollment } from '@/lib/api/enrollments';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';

export default function OrderHistoryPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    'all' | 'active' | 'completed' | 'cancelled'
  >('all');

  useEffect(() => {
    if (authLoading || !user) return;

    const fetchEnrollments = async () => {
      try {
        setLoading(true);
        const data = await enrollmentsApi.getMyEnrollments();
        setEnrollments(data);
      } catch (err) {
        console.error('Failed to fetch enrollments:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchEnrollments();
  }, [user, authLoading]);

  const getStatusBadge = (status: string) => {
    const styles = {
      active: 'bg-blue-50 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      completed: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
      cancelled: 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    };
    const dots = {
      active: 'bg-blue-500',
      completed: 'bg-emerald-500',
      cancelled: 'bg-red-500',
    };
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status as keyof typeof styles] || ''}`}>
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${dots[status as keyof typeof dots] || 'bg-slate-400'}`} />
        {status === 'active' ? t('panel.studentActive') : status === 'completed' ? t('panel.studentCompleted') : status === 'cancelled' ? t('panel.studentCancelled') : status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const filteredEnrollments =
    filter === 'all'
      ? enrollments
      : enrollments.filter((e) => e.status === filter);

  if (authLoading || loading) {
    return <div className="text-center">Loading...</div>;
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
        {t('panel.studentOrderHistory')}
      </h1>

      <div className="mb-6 flex flex-wrap gap-2">
        {(['all', 'active', 'completed', 'cancelled'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-md px-3 py-1 text-sm font-medium ${
              filter === f
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {f === 'all' ? t('panel.studentAll') : f === 'active' ? t('panel.studentActive') : f === 'completed' ? t('panel.studentCompleted') : t('panel.studentCancelled')}
          </button>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 lg:block">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.studentCourse')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.instructor')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.status')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.progress')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.studentEnrolledDate')}
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('panel.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {filteredEnrollments.map((enrollment) => (
              <tr key={enrollment.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-5 py-3.5 text-sm">
                  <div className="font-medium text-slate-900 dark:text-slate-50">
                    {enrollment.courseTitle}
                  </div>
                </td>
                <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  {enrollment.courseInstructor || 'N/A'}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                  {getStatusBadge(enrollment.status)}
                </td>
                <td className="px-5 py-3.5 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${enrollment.progress}%` }}
                      />
                    </div>
                    <span className="text-slate-600 dark:text-slate-400">
                      {enrollment.progress}%
                    </span>
                  </div>
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  {new Date(enrollment.createdAt).toLocaleDateString()}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                  <Link
                    href={`/student/explore/${enrollment.courseId}`}
                    className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
                  >
                    {t('panel.studentViewCourse')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-4 lg:hidden">
        {filteredEnrollments.map((enrollment) => (
          <div
            key={enrollment.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <h3 className="font-medium text-slate-900 dark:text-slate-50">
                {enrollment.courseTitle}
              </h3>
              {getStatusBadge(enrollment.status)}
            </div>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
              {enrollment.courseInstructor || 'N/A'}
            </p>
            <div className="mb-3">
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">{t('panel.progress')}</span>
                <span className="font-medium text-slate-900 dark:text-slate-50">{enrollment.progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${enrollment.progress}%` }}
                />
              </div>
            </div>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
              {t('panel.studentEnrolledDate')}: {new Date(enrollment.createdAt).toLocaleDateString()}
            </p>
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <Link
                href={`/student/explore/${enrollment.courseId}`}
                className="block w-full rounded-lg border border-slate-200 px-4 py-2.5 text-center text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-400 dark:hover:bg-emerald-900/30"
              >
                {t('panel.studentViewCourse')}
              </Link>
            </div>
          </div>
        ))}
      </div>

      {filteredEnrollments.length === 0 && (
        <div className="py-12 text-center text-slate-600 dark:text-slate-400">
          {t('panel.studentNoOrdersFound')}
        </div>
      )}
    </div>
  );
}
