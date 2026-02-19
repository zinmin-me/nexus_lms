'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { analyticsApi, type AnalyticsOverview, type TopCourse } from '@/lib/api/analytics';
import { useAuth } from '@/contexts/auth-context';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';

export default function AdminAnalyticsPage() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [topCourses, setTopCourses] = useState<TopCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Helper function to render only used currencies
  const renderUsedCurrencies = (
    currencyData: { MMK: number; Baht: number; USDT: number } | undefined,
    className?: string
  ) => {
    if (!currencyData) return null;
    
    const currencies = [
      { key: 'MMK' as const, value: currencyData.MMK || 0, precision: 0 },
      { key: 'Baht' as const, value: currencyData.Baht || 0, precision: 2 },
      { key: 'USDT' as const, value: currencyData.USDT || 0, precision: 2 },
    ].filter(c => c.value > 0);

    if (currencies.length === 0) return null;

    return (
      <div className={className || 'space-y-1'}>
        {currencies.map((c) => (
          <div key={c.key}>
            {c.key}: {formatCurrency(c.value, c.key, c.precision)}
          </div>
        ))}
      </div>
    );
  };

  useEffect(() => {
    if (authLoading || !isAuthenticated) {
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        const [overviewData, topCoursesData] = await Promise.all([
          analyticsApi.getOverview(),
          analyticsApi.getTopCourses(5),
        ]);
        setOverview(overviewData);
        setTopCourses(topCoursesData);
      } catch (err) {
        if (err instanceof Error && err.message.includes('Session expired')) {
          return;
        }
        setError(
          err instanceof Error ? err.message : 'Failed to load analytics data',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [isAuthenticated, authLoading]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
          {t('panel.analyticsAndReports')}
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          {t('panel.analyticsAndReportsDesc')}
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-200">
          Error: {error}
        </div>
      )}

      {/* Overview cards */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
        <OverviewCard
          title={t('panel.totalUsers')}
          value={overview?.totalUsers ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.activeUsers')}
          value={overview?.activeUsers ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.instructors')}
          value={overview?.instructors ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.students')}
          value={overview?.students ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.totalCourses')}
          value={overview?.totalCourses ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.publishedCourses')}
          value={overview?.publishedCourses ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.totalEnrollments')}
          value={overview?.totalEnrollments ?? 0}
          loading={loading}
        />
        <OverviewCard
          title={t('panel.completedEnrollments')}
          value={overview?.completedEnrollments ?? 0}
          loading={loading}
        />
      </div>

      {/* Revenue and status breakdown */}
      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.revenueOverview')}
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t('common.loading')}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1 text-sm font-bold text-slate-900 dark:text-slate-50">
                {overview?.totalRevenueByCurrency
                  ? renderUsedCurrencies(overview.totalRevenueByCurrency) || '-'
                  : formatCurrency(overview?.totalRevenue ?? 0, currency, precision)}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t('panel.estimatedTotalRevenue')}
              </p>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.enrollmentStatusTitle')}
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t('common.loading')}
            </p>
          ) : overview ? (
            <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex items-center justify-between">
                <span>{t('panel.activeTotal')}</span>
                <span className="font-semibold">
                  {overview.totalEnrollments - overview.cancelledEnrollments} /{' '}
                  {overview.totalEnrollments}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t('panel.completed')}</span>
                <span className="font-semibold">
                  {overview.completedEnrollments}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t('panel.cancelled')}</span>
                <span className="font-semibold">
                  {overview.cancelledEnrollments}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t('panel.noEnrollmentData')}
            </p>
          )}
        </div>
      </div>

      {/* Top courses table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
          {t('panel.topCoursesByEnrollment')}
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('common.loading')}
          </p>
        ) : topCourses.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('panel.noCoursesWithEnrollments')}
          </p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 rounded-xl">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60">
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {t('panel.course')}
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {t('panel.totalEnrollments')}
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {t('panel.revenue')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {topCourses.map((course) => (
                    <tr
                      key={course.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                        {course.title}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm text-slate-700 dark:text-slate-300">
                        {course.enrollmentsCount}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm text-slate-700 dark:text-slate-300">
                        {course.revenueByCurrency
                          ? renderUsedCurrencies(course.revenueByCurrency) || '-'
                          : formatCurrency(course.revenue, currency, precision)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile cards */}
            <div className="space-y-3 lg:hidden">
              {topCourses.map((course) => (
                <div
                  key={course.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-700 dark:bg-slate-800/30"
                >
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {course.title}
                  </p>
                  <div className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                    <p>
                      {t('panel.totalEnrollments')}: {course.enrollmentsCount}
                    </p>
                    <div>
                      {t('panel.revenue')}:{' '}
                      {course.revenueByCurrency
                        ? renderUsedCurrencies(course.revenueByCurrency) || '-'
                        : formatCurrency(course.revenue, currency, precision)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface OverviewCardProps {
  title: string;
  value: number;
  loading: boolean;
}

function OverviewCard({ title, value, loading }: OverviewCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </p>
      <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
        {loading ? '...' : value.toLocaleString()}
      </p>
    </div>
  );
}

