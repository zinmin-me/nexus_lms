'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  instructorDashboardApi,
  type DashboardData,
  type ActivityItem,
} from '@/lib/api/instructor-dashboard';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';

export default function InstructorDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const { currency, precision } = useCurrency();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month'>('month');

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor') {
      void fetchDashboardData();
    } else if (!authLoading && user?.role !== 'instructor') {
      router.push('/');
    }
  }, [user, authLoading, dateRange]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await instructorDashboardApi.getDashboard();
      setDashboardData(data);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
      const errorMessage =
        err instanceof Error ? err.message : t('panel.failedToLoadDashboard');
      setError(errorMessage);
      // Only show toast for non-401 errors (401 will redirect to login)
      if (!errorMessage.includes('401') && !errorMessage.includes('Session expired')) {
        toast.error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-6 text-center text-slate-600 dark:text-slate-400">
        {t('panel.loadingDashboard')}
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="p-6 text-center text-red-600 dark:text-red-400">
        {error || t('panel.failedToLoadDashboard')}
      </div>
    );
  }

  const { metrics, recentActivity, todos, earningsSnapshot, engagementInsights, draftCounts, publishedCounts } =
    dashboardData;

  const safeByCurrency = earningsSnapshot.byCurrency ?? {
    today: { MMK: 0, Baht: 0, USDT: 0 },
    thisMonth: { MMK: 0, Baht: 0, USDT: 0 },
    pendingBalance: { MMK: 0, Baht: 0, USDT: 0 },
    availableBalance: { MMK: 0, Baht: 0, USDT: 0 },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
            {t('panel.instructorTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 sm:mt-2 sm:text-base">
            {t('panel.instructorSubtitle')}
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as 'today' | 'week' | 'month')}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50 sm:w-auto"
          >
            <option value="today">{t('panel.today')}</option>
            <option value="week">{t('panel.last7Days')}</option>
            <option value="month">{t('panel.thisMonth')}</option>
          </select>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <MetricCard
          title={t('panel.newEnrollments')}
          value={
            dateRange === 'today'
              ? metrics.enrollments.today
              : dateRange === 'week'
                ? metrics.enrollments.thisWeek
                : metrics.enrollments.thisMonth
          }
          subtitle={dateRange === 'today' ? t('panel.today') : dateRange === 'week' ? t('panel.thisWeek') : t('panel.thisMonth')}
          icon="👥"
        />
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.revenue')}</p>
              <div className="mt-1 space-y-1 text-sm text-slate-900 dark:text-slate-50">
                {(() => {
                  const revenueData = dateRange === 'today'
                    ? metrics.revenue?.todayByCurrency
                    : metrics.revenue?.thisMonthByCurrency;

                  if (!revenueData) {
                    return <div>-</div>;
                  }

                  const currencies = [
                    { key: 'MMK' as const, value: revenueData.MMK || 0, precision: 0 },
                    { key: 'Baht' as const, value: revenueData.Baht || 0, precision: 2 },
                    { key: 'USDT' as const, value: revenueData.USDT || 0, precision: 2 },
                  ].filter(c => c.value > 0);

                  return currencies.length > 0 ? (
                    currencies.map((c) => (
                      <div key={c.key}>
                        {c.key}: {formatCurrency(c.value, c.key, c.precision)}
                      </div>
                    ))
                  ) : (
                    <div>-</div>
                  );
                })()}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {dateRange === 'today' ? t('panel.today') : t('panel.thisMonth')}
              </p>
            </div>
            <span className="text-3xl">💰</span>
          </div>
        </div>
        <MetricCard
          title={t('panel.completionRate')}
          value={`${metrics.courseCompletionRate.toFixed(1)}%`}
          subtitle={t('panel.overall')}
          icon="✅"
        />
        <MetricCard
          title={t('panel.activeCourses')}
          value={publishedCounts.courses}
          subtitle={t('panel.published')}
          icon="📚"
        />
      </div>

      {/* Charts and Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3 lg:grid-rows-[auto_auto] lg:items-stretch">
        {/* Row 1: Course Sales Trend */}
        <div className="flex min-h-[300px] flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:min-h-[400px] sm:p-6 lg:col-span-2">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
            {t('panel.courseSalesTrend')}
          </h2>
          <div className="flex-1">
            {metrics.courseSalesTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.courseSalesTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => format(new Date(value), 'MMM d')}
                  />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip
                    formatter={(value, name) => {
                      if (value === undefined || value === null) return 'N/A';
                      if (name === 'revenue') {
                        return formatCurrency(value as number, currency, precision);
                      }
                      return value;
                    }}
                    labelFormatter={(label) => format(new Date(label), 'MMM d, yyyy')}
                  />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="sales"
                    stroke="#3b82f6"
                    name={t('panel.sales')}
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    name={t('panel.revenue')}
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-slate-500 dark:text-slate-400">
                {t('panel.noSalesData')}
              </div>
            )}
          </div>
        </div>

        {/* Row 1: Earnings Snapshot */}
        <div className="flex min-h-[300px] flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:min-h-[400px] sm:p-6">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
            {t('panel.earningsSnapshot')}
          </h2>
          <div className="flex flex-1 flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.today')}</p>
                <div className="mt-1 space-y-1 text-xs text-slate-900 dark:text-slate-50">
                  <div>MMK: {formatCurrency(safeByCurrency.today.MMK, 'MMK', 0)}</div>
                  <div>Baht: {formatCurrency(safeByCurrency.today.Baht, 'Baht', 2)}</div>
                  <div>USDT: {formatCurrency(safeByCurrency.today.USDT, 'USDT', 2)}</div>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.thisMonth')}</p>
                <div className="mt-1 space-y-1 text-xs text-slate-900 dark:text-slate-50">
                  <div>MMK: {formatCurrency(safeByCurrency.thisMonth.MMK, 'MMK', 0)}</div>
                  <div>Baht: {formatCurrency(safeByCurrency.thisMonth.Baht, 'Baht', 2)}</div>
                  <div>USDT: {formatCurrency(safeByCurrency.thisMonth.USDT, 'USDT', 2)}</div>
                </div>
              </div>
              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.pendingBalance')}</p>
                <div className="mt-1 space-y-1 text-xs font-semibold text-slate-900 dark:text-slate-50">
                  <div>MMK: {formatCurrency(safeByCurrency.pendingBalance.MMK, 'MMK', 0)}</div>
                  <div>Baht: {formatCurrency(safeByCurrency.pendingBalance.Baht, 'Baht', 2)}</div>
                  <div>USDT: {formatCurrency(safeByCurrency.pendingBalance.USDT, 'USDT', 2)}</div>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.availableForWithdrawal')}</p>
                <div className="mt-1 space-y-1 text-xs font-semibold text-green-600 dark:text-green-400">
                  <div>MMK: {formatCurrency(safeByCurrency.availableBalance.MMK, 'MMK', 0)}</div>
                  <div>Baht: {formatCurrency(safeByCurrency.availableBalance.Baht, 'Baht', 2)}</div>
                  <div>USDT: {formatCurrency(safeByCurrency.availableBalance.USDT, 'USDT', 2)}</div>
                </div>
              </div>
            </div>
            <Link
              href="/instructor/earnings"
              className="block w-full rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t('panel.viewFullEarningsDashboard')}
            </Link>
          </div>
        </div>

        {/* Row 2: Recent Activity Feed - 3 visible rows, scrollable, minimal scrollbar */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 sm:p-6">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
            {t('panel.recentActivity')}
          </h2>
          <div className="max-h-44 min-h-44 shrink-0 overflow-y-auto recent-activity-scroll">
            {recentActivity.length > 0 ? (
              <div className="space-y-3">
                {recentActivity.map((activity) => (
                  <ActivityItem key={activity.id} activity={activity} t={t} />
                ))}
              </div>
            ) : (
              <p className="text-center text-slate-500 dark:text-slate-400">
                {t('panel.noRecentActivity')}
              </p>
            )}
          </div>
        </div>

        {/* Row 2: Draft & Quick Actions - same height as Recent Activity */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="mb-3 shrink-0 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
            {t('panel.draftsQuickActions')}
          </h2>
          <div className="flex flex-1 flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600 dark:text-slate-400">{t('panel.draftCourses')}</span>
                <span className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {draftCounts.courses}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600 dark:text-slate-400">{t('panel.draftLessons')}</span>
                <span className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {draftCounts.lessons}
                </span>
              </div>
            </div>
            <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
              <Link
                href="/instructor/courses?create=true"
                className="block w-full rounded-md bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {t('panel.createNewCourse')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Student Engagement Insights */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-lg">
          {t('panel.studentEngagementInsights')}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {engagementInsights.mostActiveCourse && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800 sm:p-4">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('panel.mostActiveCourse')}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                {engagementInsights.mostActiveCourse.courseName}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {engagementInsights.mostActiveCourse.enrollmentCount} {t('panel.enrollmentsCount')}
              </p>
            </div>
          )}
          {engagementInsights.highestDropOffCourse && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/30 sm:p-4">
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {t('panel.highestDropOff')}
              </p>
              <p className="mt-1 text-sm font-semibold text-red-900 dark:text-red-100">
                {engagementInsights.highestDropOffCourse.courseName}
              </p>
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {engagementInsights.highestDropOffCourse.dropOffRate.toFixed(1)}% {t('panel.completion')}
              </p>
            </div>
          )}
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800 sm:p-4">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('panel.avgLessonCompletionTime')}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
              {engagementInsights.averageLessonCompletionTime &&
                engagementInsights.averageLessonCompletionTime > 0
                ? `${Math.round(engagementInsights.averageLessonCompletionTime)} min`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800 sm:p-4">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('panel.engagementTrend')}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
              {engagementInsights.engagementTrend === 'up' && `📈 ${t('panel.growthUp')}`}
              {engagementInsights.engagementTrend === 'down' && `📉 ${t('panel.growthDown')}`}
              {engagementInsights.engagementTrend === 'stable' && `➡️ ${t('panel.growthStable')}`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4">
      <div className="flex items-center justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-600 dark:text-slate-400">{title}</p>
          <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">{value}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <span className="text-2xl sm:text-3xl">{icon}</span>
      </div>
    </div>
  );
}

function ActivityItem({
  activity,
  t,
}: {
  activity: ActivityItem;
  t: (key: string, opts?: Record<string, string>) => string;
}) {
  const getActivityIcon = () => {
    switch (activity.type) {
      case 'enrollment':
        return '👤';
      case 'lesson_completion':
        return '✅';
      case 'course_review':
        return '⭐';
      default:
        return '📝';
    }
  };

  const getActivityText = () => {
    const name = activity.studentName ?? '';
    switch (activity.type) {
      case 'enrollment':
        return t('panel.instructorActivityEnrolled', { studentName: name });
      case 'lesson_completion':
        return t('panel.instructorActivityLessonCompletion', { studentName: name });
      case 'course_review':
        return t('panel.instructorActivityCourseReview', { studentName: name });
      default:
        return t('panel.instructorActivityDefault');
    }
  };

  return (
    <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800 sm:gap-3 sm:p-3">
      <span className="text-lg sm:text-xl">{getActivityIcon()}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-900 dark:text-slate-50 sm:text-sm">
          {getActivityText()}{' '}
          <Link
            href={`/instructor/courses/${activity.courseId}/sections`}
            className="font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            {activity.courseName}
          </Link>
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
        </p>
      </div>
    </div>
  );
}

