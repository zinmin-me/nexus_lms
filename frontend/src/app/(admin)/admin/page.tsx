'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  adminDashboardApi,
  type AdminDashboardData,
  type AdminActivityItem,
} from '@/lib/api/admin-dashboard';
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

export default function AdminDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const { currency, precision } = useCurrency();
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month'>('month');

  useEffect(() => {
    if (!authLoading && (user?.role === 'admin' || user?.role === 'super_admin')) {
      void fetchDashboardData();
    } else if (!authLoading && user?.role !== 'admin' && user?.role !== 'super_admin') {
      router.push('/');
    }
  }, [user, authLoading, dateRange]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminDashboardApi.getDashboard();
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

  const { metrics, recentActivity, platformInsights, summary } = dashboardData;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
            {t('panel.adminTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 sm:mt-2 sm:text-base">
            {t('panel.adminSubtitle')}
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as 'today' | 'week' | 'month')}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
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
          href="/admin/enrollments"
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
            <span className="text-2xl sm:text-3xl">💰</span>
          </div>
        </div>
        <MetricCard
          title={t('panel.completionRate')}
          value={`${metrics.courseCompletionRate.toFixed(1)}%`}
          subtitle={t('panel.overall')}
          icon="✅"
        />
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.platformEarnings')}</p>
              <div className="mt-1 space-y-1 text-sm text-slate-900 dark:text-slate-50">
                {(() => {
                  const earningsData = dateRange === 'today' 
                    ? metrics.platformEarnings?.todayByCurrency 
                    : metrics.platformEarnings?.thisMonthByCurrency;
                  
                  if (!earningsData) {
                    return <div>-</div>;
                  }
                  
                  const currencies = [
                    { key: 'MMK' as const, value: earningsData.MMK || 0, precision: 0 },
                    { key: 'Baht' as const, value: earningsData.Baht || 0, precision: 2 },
                    { key: 'USDT' as const, value: earningsData.USDT || 0, precision: 2 },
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
            <span className="text-2xl sm:text-3xl">💵</span>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        <SummaryCard title={t('panel.totalUsers')} value={summary.totalUsers} href="/admin/users" />
        <SummaryCard title={t('panel.totalCourses')} value={summary.totalCourses} href="/admin/courses" />
        <SummaryCard
          title={t('panel.totalEnrollments')}
          value={summary.totalEnrollments}
          href="/admin/enrollments"
        />
        <SummaryCard title={t('panel.categories')} value={summary.totalCategories} href="/admin/categories" />
        <SummaryCard
          title={t('panel.instructors')}
          value={summary.activeInstructors}
          href="/admin/instructors"
        />
        <SummaryCard title={t('panel.students')} value={summary.activeStudents} href="/admin/students" />
      </div>

      {/* Charts and Main Content Grid */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        {/* Row 1: Enrollment Trend */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-2">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.enrollmentRevenueTrend')}
          </h2>
          <div className="flex-1">
            {metrics.enrollmentTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={metrics.enrollmentTrend}>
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
                    dataKey="enrollments"
                    stroke="#3b82f6"
                    name={t('panel.newEnrollments')}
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
                {t('panel.noEnrollmentData')}
              </div>
            )}
          </div>
        </div>

        {/* Row 1: Revenue Snapshot */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.revenueSnapshot')}
          </h2>
          <div className="flex flex-1 flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.today')}</p>
                <div className="mt-1 space-y-1 text-xs text-slate-900 dark:text-slate-50">
                  {(() => {
                    const revenueData = metrics.revenue?.todayByCurrency;
                    if (!revenueData) return <div>-</div>;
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
              </div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.thisMonth')}</p>
                <div className="mt-1 space-y-1 text-xs text-slate-900 dark:text-slate-50">
                  {(() => {
                    const revenueData = metrics.revenue?.thisMonthByCurrency;
                    if (!revenueData) return <div>-</div>;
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
              </div>
              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.totalRevenue')}</p>
                <div className="mt-1 space-y-1 text-xs font-semibold text-slate-900 dark:text-slate-50">
                  {(() => {
                    const revenueData = metrics.revenue?.totalByCurrency;
                    if (!revenueData) return <div>-</div>;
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
              </div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('panel.platformEarnings')}</p>
                <div className="mt-1 space-y-1 text-xs font-semibold text-green-600 dark:text-green-400">
                  {(() => {
                    const earningsData = metrics.platformEarnings?.totalByCurrency;
                    if (!earningsData) return <div>-</div>;
                    const currencies = [
                      { key: 'MMK' as const, value: earningsData.MMK || 0, precision: 0 },
                      { key: 'Baht' as const, value: earningsData.Baht || 0, precision: 2 },
                      { key: 'USDT' as const, value: earningsData.USDT || 0, precision: 2 },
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
              </div>
            </div>
            <Link
              href="/admin/earnings"
              className="block w-full rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t('panel.viewFullEarnings')}
            </Link>
          </div>
        </div>

        {/* Row 2: Recent Activity Feed */}
        <div className="flex h-[320px] flex-col rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:h-[41vh] sm:p-6 lg:col-span-2 recent-activity-container">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.recentActivity')}
          </h2>
          <div className="flex-1 overflow-y-auto recent-activity-scroll">
            {recentActivity.length > 0 ? (
              <div className="space-y-3">
                {recentActivity.slice(0, 10).map((activity) => (
                  <AdminActivityItem key={activity.id} activity={activity} currency={currency} precision={precision} t={t} />
                ))}
              </div>
            ) : (
              <p className="text-center text-slate-500 dark:text-slate-400">
                {t('panel.noRecentActivity')}
              </p>
            )}
          </div>
        </div>

        {/* Row 2: Platform Insights */}
        <div className="flex min-h-[320px] flex-col rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:min-h-[400px] sm:p-6">
          <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-50">
            {t('panel.platformInsights')}
          </h2>
          <div className="flex flex-1 flex-col justify-between space-y-4">
            <div className="space-y-4">
              {platformInsights.topPerformingCourse && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t('panel.topCourse')}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {platformInsights.topPerformingCourse.courseName}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {platformInsights.topPerformingCourse.enrollmentCount} {t('panel.enrollmentsCount')} •{' '}
                    {formatCurrency(
                      platformInsights.topPerformingCourse.revenue,
                      currency,
                      precision,
                    )}
                  </p>
                </div>
              )}
              {platformInsights.mostActiveInstructor && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t('panel.topInstructor')}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {platformInsights.mostActiveInstructor.instructorName}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {platformInsights.mostActiveInstructor.courseCount} {t('panel.coursesCount')} •{' '}
                    {formatCurrency(
                      platformInsights.mostActiveInstructor.totalEarnings,
                      currency,
                      precision,
                    )}{' '}
                    {t('panel.earned')}
                  </p>
                </div>
              )}
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('panel.growthTrend')}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {platformInsights.growthTrend === 'up' && `📈 ${t('panel.growthUp')}`}
                  {platformInsights.growthTrend === 'down' && `📉 ${t('panel.growthDown')}`}
                  {platformInsights.growthTrend === 'stable' && `➡️ ${t('panel.growthStable')}`}
                </p>
              </div>
            </div>
            <Link
              href="/admin/analytics"
              className="block w-full rounded-md border border-slate-300 px-4 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('panel.viewAnalytics')}
            </Link>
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
  href,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: string;
  href?: string;
}) {
  const content = (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4">
      <div className="flex items-center justify-between">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-slate-600 dark:text-slate-400">{title}</p>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">{value}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <span className="ml-2 text-2xl sm:text-3xl">{icon}</span>
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}

function SummaryCard({
  title,
  value,
  href,
}: {
  title: string;
  value: number;
  href?: string;
}) {
  const content = (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-3">
      <p className="truncate text-xs text-slate-600 dark:text-slate-400">{title}</p>
      <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-50 sm:text-xl">
        {value.toLocaleString()}
      </p>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}

function AdminActivityItem({
  activity,
  currency,
  precision,
  t,
}: {
  activity: AdminActivityItem;
  currency: string;
  precision: number;
  t: (key: string, opts?: Record<string, string>) => string;
}) {
  const getActivityIcon = () => {
    switch (activity.type) {
      case 'enrollment':
        return '👤';
      case 'course_created':
        return '📚';
      case 'user_registered':
        return '➕';
      case 'payment_approved':
        return '💳';
      case 'payout_processed':
        return '💰';
      default:
        return '📝';
    }
  };

  const getActivityText = () => {
    switch (activity.type) {
      case 'enrollment':
        return t('panel.activityEnrolled', { userName: activity.userName ?? '', courseName: activity.courseName ?? '' });
      case 'course_created':
        return t('panel.activityCourseCreated', { userName: activity.userName ?? '', courseName: activity.courseName ?? '' });
      case 'user_registered':
        return t('panel.activityRegistered', { userName: activity.userName ?? '', role: activity.metadata?.role ?? 'user' });
      case 'payment_approved':
        return t('panel.activityPaymentApproved', { userName: activity.userName ?? '' });
      case 'payout_processed':
        return t('panel.activityPayoutProcessed', { userName: activity.userName ?? '' });
      default:
        return t('panel.activity');
    }
  };

  return (
    <div className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
      <span className="text-xl">{getActivityIcon()}</span>
      <div className="flex-1">
        <p className="text-sm text-slate-900 dark:text-slate-50">{getActivityText()}</p>
        {activity.amount && (
          <p className="mt-1 text-xs font-semibold text-green-600 dark:text-green-400">
            {formatCurrency(activity.amount, currency, precision)}
          </p>
        )}
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
        </p>
      </div>
    </div>
  );
}
