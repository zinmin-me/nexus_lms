'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { instructorEarningsApi, type EarningsSummary, type CourseBreakdown, type InstructorEarning } from '@/lib/api/instructor-earnings';
import { instructorPayoutsApi, type InstructorPayout } from '@/lib/api/instructor-payouts';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';

export default function InstructorEarningsPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [courses, setCourses] = useState<CourseBreakdown[]>([]);
  const [transactions, setTransactions] = useState<InstructorEarning[]>([]);
  const [payouts, setPayouts] = useState<InstructorPayout[]>([]);
  const [availableBalance, setAvailableBalance] = useState<number | null>(null);
  const [availableBalanceByCurrency, setAvailableBalanceByCurrency] = useState<{ MMK: number; Baht: number; USDT: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'courses' | 'transactions' | 'payouts'>('overview');
  
  // Payout request state
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutCurrency, setPayoutCurrency] = useState<'MMK' | 'Baht' | 'USDT' | ''>('');
  const [requesting, setRequesting] = useState(false);

  // Helper function to render only used currencies
  const renderUsedCurrencies = (
    currencyData: { MMK: number; Baht: number; USDT: number } | undefined,
    className?: string
  ) => {
    if (!currencyData) return null;
    
    const currencies = [
      { key: 'MMK' as const, value: currencyData.MMK, precision: 0 },
      { key: 'Baht' as const, value: currencyData.Baht, precision: 2 },
      { key: 'USDT' as const, value: currencyData.USDT, precision: 2 },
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
    if (authLoading || !user) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const [summaryData, coursesData, transactionsData, payoutsData, balanceData] = await Promise.all([
          instructorEarningsApi.getSummary(),
          instructorEarningsApi.getCourses(),
          instructorEarningsApi.getTransactions(),
          instructorPayoutsApi.getMyPayouts(),
          instructorPayoutsApi.getAvailableBalance(),
        ]);
        setSummary(summaryData);
        setCourses(coursesData);
        setTransactions(transactionsData);
        setPayouts(payoutsData);
        setAvailableBalance(balanceData.availableBalance);
        setAvailableBalanceByCurrency(balanceData.availableBalanceByCurrency);
      } catch (err) {
        console.error('Failed to fetch earnings data:', err);
        toast.error(t('panel.instructorFailedToLoadEarnings'));
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [user, authLoading]);

  const handleRequestPayout = async () => {
    if (!payoutAmount || parseFloat(payoutAmount) <= 0) {
      toast.error(t('panel.instructorPleaseEnterValidAmount'));
      return;
    }

    if (!payoutCurrency) {
      toast.error('Please select a currency');
      return;
    }

    const amount = parseFloat(payoutAmount);
    const maxAmount = availableBalanceByCurrency?.[payoutCurrency] ?? 0;

    if (amount > maxAmount) {
      const precision = payoutCurrency === 'MMK' ? 0 : 2;
      toast.error(`Insufficient ${payoutCurrency} balance. Available: ${formatCurrency(maxAmount, payoutCurrency, precision)}`);
      return;
    }

    setRequesting(true);
    try {
      await instructorPayoutsApi.requestPayout({ 
        amount,
        currency: payoutCurrency as 'MMK' | 'Baht' | 'USDT',
      });
      toast.success(t('panel.instructorPayoutRequestSubmitted'));
      setShowPayoutModal(false);
      setPayoutAmount('');
      setPayoutCurrency('');
      // Refresh data
      const [payoutsData, balanceData] = await Promise.all([
        instructorPayoutsApi.getMyPayouts(),
        instructorPayoutsApi.getAvailableBalance(),
      ]);
      setPayouts(payoutsData);
      setAvailableBalance(balanceData.availableBalance);
      setAvailableBalanceByCurrency(balanceData.availableBalanceByCurrency);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('panel.instructorFailedToRequestPayout'));
    } finally {
      setRequesting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      paid: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      requested: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      approved: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
      cancelled: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',
      adjusted: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
    };
    // Map internal status codes to human-friendly labels
    const labels: Record<string, string> = {
      // For instructor earnings, show "Earning" instead of "pending"
      pending: t('panel.instructorEarningStatusEarning', 'Earning'),
      paid: t('panel.instructorStatusPaid', 'Paid'),
      requested: t('panel.instructorStatusRequested', 'Requested'),
      approved: t('panel.instructorStatusApproved', 'Approved'),
      rejected: t('panel.instructorStatusRejected', 'Rejected'),
      cancelled: t('panel.instructorStatusCancelled', 'Cancelled'),
      adjusted: t('panel.instructorStatusAdjusted', 'Adjusted'),
    };

    return (
      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${styles[status as keyof typeof styles] || ''}`}>
        {labels[status] || status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (authLoading || loading) {
    return <div className="text-center py-8">{t('panel.instructorLoadingEarningsData')}</div>;
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
          {t('panel.instructorEarningsDashboard')}
        </h1>
        {availableBalance !== null && availableBalance > 0 && (
          <button
            onClick={() => setShowPayoutModal(true)}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
          >
            {t('panel.instructorRequestPayout')}
          </button>
        )}
      </div>

      {/* Earnings Overview Cards */}
      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
              {t('panel.instructorTotalLifetimeEarnings')}
            </p>
            <div className="mt-2 space-y-1 text-xs text-slate-900 dark:text-slate-50 sm:text-sm">
              <div>MMK: {formatCurrency(summary.totalEarningsByCurrency.MMK, 'MMK', 0)}</div>
              <div>Baht: {formatCurrency(summary.totalEarningsByCurrency.Baht, 'Baht', 2)}</div>
              <div>USDT: {formatCurrency(summary.totalEarningsByCurrency.USDT, 'USDT', 2)}</div>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
              {t('panel.instructorCurrentMonthEarnings')}
            </p>
            <div className="mt-2 space-y-1 text-xs font-semibold text-green-600 dark:text-green-400 sm:text-sm">
              <div>MMK: {formatCurrency(summary.currentMonthEarningsByCurrency.MMK, 'MMK', 0)}</div>
              <div>Baht: {formatCurrency(summary.currentMonthEarningsByCurrency.Baht, 'Baht', 2)}</div>
              <div>USDT: {formatCurrency(summary.currentMonthEarningsByCurrency.USDT, 'USDT', 2)}</div>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
              {t('panel.instructorAvailableBalance')}
            </p>
            <div className="mt-2 space-y-1 text-xs font-semibold text-blue-600 dark:text-blue-400 sm:text-sm">
              <div>MMK: {formatCurrency(summary.availableBalanceByCurrency.MMK, 'MMK', 0)}</div>
              <div>Baht: {formatCurrency(summary.availableBalanceByCurrency.Baht, 'Baht', 2)}</div>
              <div>USDT: {formatCurrency(summary.availableBalanceByCurrency.USDT, 'USDT', 2)}</div>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
              {t('panel.instructorPendingEarnings')}
            </p>
            <div className="mt-2 space-y-1 text-xs font-semibold text-yellow-600 dark:text-yellow-400 sm:text-sm">
              <div>MMK: {formatCurrency(summary.pendingEarningsByCurrency.MMK, 'MMK', 0)}</div>
              <div>Baht: {formatCurrency(summary.pendingEarningsByCurrency.Baht, 'Baht', 2)}</div>
              <div>USDT: {formatCurrency(summary.pendingEarningsByCurrency.USDT, 'USDT', 2)}</div>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 border-b border-slate-200 dark:border-slate-800">
        <nav className="-mb-px flex overflow-x-auto space-x-4 sm:space-x-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(['overview', 'courses', 'transactions', 'payouts'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium capitalize ${activeTab === tab
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
                }`}
            >
              {tab === 'overview' ? t('panel.instructorOverview') : tab === 'courses' ? t('panel.instructorCourseBreakdown') : tab === 'transactions' ? t('panel.instructorTransactionHistory') : t('panel.instructorPayouts')}
            </button>
          ))}
        </nav>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && summary && (
        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-50 sm:mb-4 sm:text-xl">
              {t('panel.instructorEarningsSummary')}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">{t('panel.instructorTotalSales')}</p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-50 sm:text-2xl">
                  {summary.totalSales}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">{t('panel.instructorPaidEarnings')}</p>
                <div className="mt-1 space-y-1 text-xs font-semibold text-green-600 dark:text-green-400 sm:text-sm">
                  <div>MMK: {formatCurrency(summary.paidEarningsByCurrency.MMK, 'MMK', 0)}</div>
                  <div>Baht: {formatCurrency(summary.paidEarningsByCurrency.Baht, 'Baht', 2)}</div>
                  <div>USDT: {formatCurrency(summary.paidEarningsByCurrency.USDT, 'USDT', 2)}</div>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">{t('panel.instructorPendingEarnings')}</p>
                <div className="mt-1 space-y-1 text-xs font-bold text-yellow-600 dark:text-yellow-400 sm:text-sm">
                  <div>MMK: {formatCurrency(summary.pendingEarningsByCurrency.MMK, 'MMK', 0)}</div>
                  <div>Baht: {formatCurrency(summary.pendingEarningsByCurrency.Baht, 'Baht', 2)}</div>
                  <div>USDT: {formatCurrency(summary.pendingEarningsByCurrency.USDT, 'USDT', 2)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Course Breakdown Tab */}
      {activeTab === 'courses' && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 shadow-sm dark:border-slate-800">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.course')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorEnrollments')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorGrossRevenue')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorNetEarnings')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {courses.map((course) => (
                  <tr key={course.courseId} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium text-slate-900 dark:text-slate-50">
                      {course.courseTitle}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {course.enrollments}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {renderUsedCurrencies(course.grossRevenueByCurrency) || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-green-600 dark:text-green-400">
                      {renderUsedCurrencies(course.netEarningsByCurrency) || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile cards */}
          <div className="lg:hidden space-y-3">
            {courses.length === 0 ? (
              <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                {t('panel.instructorNoCourseEarnings')}
              </div>
            ) : (
              courses.map((course) => (
                <div
                  key={course.courseId}
                  className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4"
                >
                  <h3 className="text-sm font-medium text-slate-900 dark:text-slate-50 sm:text-base">{course.courseTitle}</h3>
                  <div className="mt-2 space-y-1.5 text-xs sm:mt-3 sm:space-y-2 sm:text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{t('panel.instructorEnrollments')}</span>
                      <span>{course.enrollments}</span>
                    </div>
                    <div>
                      <span className="text-slate-600 dark:text-slate-400">{t('panel.instructorGrossRevenue')}</span>
                      <div className="mt-0.5">{renderUsedCurrencies(course.grossRevenueByCurrency) || '-'}</div>
                    </div>
                    <div>
                      <span className="text-slate-600 dark:text-slate-400">{t('panel.instructorNetEarnings')}</span>
                      <div className="mt-0.5 font-semibold text-green-600 dark:text-green-400">
                        {renderUsedCurrencies(course.netEarningsByCurrency) || '-'}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Transaction History Tab */}
      {activeTab === 'transactions' && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 shadow-sm dark:border-slate-800">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorDate')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.course')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorAmount')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.status')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorNotes')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {transactions.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                      {format(new Date(transaction.createdAt), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {transaction.courseTitle}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {transaction.instructorEarningByCurrency
                        ? renderUsedCurrencies(transaction.instructorEarningByCurrency) || '-'
                        : formatCurrency(transaction.instructorEarning, currency, precision)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                      {getStatusBadge(transaction.status)}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {transaction.adjustmentReason && (
                        <span className="text-orange-600 dark:text-orange-400">
                          {t('panel.instructorAdjusted')} {transaction.adjustmentReason}
                        </span>
                      )}
                      {transaction.paidAt && (
                        <span className="text-green-600 dark:text-green-400">
                          {t('panel.instructorPaidOn')} {format(new Date(transaction.paidAt), 'MMM dd, yyyy')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile cards */}
          <div className="lg:hidden space-y-3">
            {transactions.length === 0 ? (
              <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                {t('panel.instructorNoTransactions')}
              </div>
            ) : (
              transactions.map((transaction) => (
                <div
                  key={transaction.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-slate-900 dark:text-slate-50">
                      {format(new Date(transaction.createdAt), 'MMM dd, yyyy')}
                    </span>
                    {getStatusBadge(transaction.status)}
                  </div>
                  <h3 className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-50 sm:mt-2 sm:text-base">{transaction.courseTitle}</h3>
                  <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-slate-50 sm:mt-2 sm:text-sm">
                    {transaction.instructorEarningByCurrency
                      ? renderUsedCurrencies(transaction.instructorEarningByCurrency) || '-'
                      : formatCurrency(transaction.instructorEarning, currency, precision)}
                  </div>
                  {(transaction.adjustmentReason || transaction.paidAt) && (
                    <div className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                      {transaction.adjustmentReason && (
                        <span className="text-orange-600 dark:text-orange-400">
                          {t('panel.instructorAdjusted')} {transaction.adjustmentReason}
                        </span>
                      )}
                      {transaction.paidAt && (
                        <span className="text-green-600 dark:text-green-400">
                          {t('panel.instructorPaidOn')} {format(new Date(transaction.paidAt), 'MMM dd, yyyy')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Payouts Tab */}
      {activeTab === 'payouts' && (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200 shadow-sm dark:border-slate-800">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorDate')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorAmount')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.status')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorPaymentMethod')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorReference')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructorNotes')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {payouts.map((payout) => (
                  <tr key={payout.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                      {format(new Date(payout.createdAt), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {payout.amountByCurrency
                        ? renderUsedCurrencies(payout.amountByCurrency) || '-'
                        : formatCurrency(payout.amount, currency, precision)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                      {getStatusBadge(payout.status)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {payout.paymentMethod || '-'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm font-mono text-slate-600 dark:text-slate-400">
                      {payout.paymentReference || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                      {payout.rejectionReason && (
                        <span className="text-red-600 dark:text-red-400">
                          {t('panel.instructorRejected')} {payout.rejectionReason}
                        </span>
                      )}
                      {payout.notes && <span>{payout.notes}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile cards */}
          <div className="lg:hidden space-y-3">
            {payouts.length === 0 ? (
              <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                {t('panel.instructorNoPayoutRequests')}
              </div>
            ) : (
              payouts.map((payout) => (
                <div
                  key={payout.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-slate-900 dark:text-slate-50">
                      {format(new Date(payout.createdAt), 'MMM dd, yyyy')}
                    </span>
                    {getStatusBadge(payout.status)}
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {payout.amountByCurrency
                      ? renderUsedCurrencies(payout.amountByCurrency) || '-'
                      : formatCurrency(payout.amount, currency, precision)}
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                    <div>
                      <span className="text-slate-500 dark:text-slate-500">{t('panel.instructorPaymentMethod')}: </span>
                      {payout.paymentMethod || '-'}
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-500">{t('panel.instructorReference')}: </span>
                      <span className="font-mono break-all">{payout.paymentReference || '-'}</span>
                    </div>
                  </div>
                  {(payout.rejectionReason || payout.notes) && (
                    <div className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                      {payout.rejectionReason && (
                        <span className="text-red-600 dark:text-red-400">
                          {t('panel.instructorRejected')} {payout.rejectionReason}
                        </span>
                      )}
                      {payout.notes && <span>{payout.notes}</span>}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Payout Request Modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {t('panel.instructorRequestPayoutTitle')}
            </h2>
            <div className="mb-4">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                {t('panel.instructorAvailableBalanceLabel')}
              </p>
              <div className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
                {availableBalanceByCurrency ? (
                  (() => {
                    const currencies = [
                      { key: 'MMK' as const, value: availableBalanceByCurrency.MMK, precision: 0 },
                      { key: 'Baht' as const, value: availableBalanceByCurrency.Baht, precision: 2 },
                      { key: 'USDT' as const, value: availableBalanceByCurrency.USDT, precision: 2 },
                    ].filter(c => c.value > 0);
                    
                    return currencies.length > 0 ? (
                      currencies.map((c) => (
                        <div key={c.key} className="flex items-center justify-between">
                          <span>{c.key}:</span>
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {formatCurrency(c.value, c.key, c.precision)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-500">No available balance</div>
                    );
                  })()
                ) : (
                  <div className="font-semibold text-blue-600 dark:text-blue-400">
                    {formatCurrency(availableBalance ?? 0, currency, precision)}
                  </div>
                )}
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                {t('panel.instructorSelectCurrency')}
              </label>
              <select
                value={payoutCurrency}
                onChange={(e) => {
                  setPayoutCurrency(e.target.value as 'MMK' | 'Baht' | 'USDT' | '');
                  setPayoutAmount('');
                }}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
              >
                <option value="">-- Select Currency --</option>
                {availableBalanceByCurrency && availableBalanceByCurrency.MMK > 0 && (
                  <option value="MMK">MMK (Available: {formatCurrency(availableBalanceByCurrency.MMK, 'MMK', 0)})</option>
                )}
                {availableBalanceByCurrency && availableBalanceByCurrency.Baht > 0 && (
                  <option value="Baht">Baht (Available: {formatCurrency(availableBalanceByCurrency.Baht, 'Baht', 2)})</option>
                )}
                {availableBalanceByCurrency && availableBalanceByCurrency.USDT > 0 && (
                  <option value="USDT">USDT (Available: {formatCurrency(availableBalanceByCurrency.USDT, 'USDT', 2)})</option>
                )}
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                {t('panel.instructorPayoutAmount')}
              </label>
              <input
                type="number"
                step={payoutCurrency === 'MMK' ? '1' : '0.01'}
                min="0.01"
                max={payoutCurrency && availableBalanceByCurrency ? availableBalanceByCurrency[payoutCurrency as 'MMK' | 'Baht' | 'USDT'] : availableBalance || 0}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                disabled={!payoutCurrency}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50 dark:disabled:bg-slate-900"
                placeholder={payoutCurrency ? t('panel.instructorEnterAmount') : 'Select currency first'}
              />
              {payoutCurrency && availableBalanceByCurrency && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Max: {formatCurrency(availableBalanceByCurrency[payoutCurrency as 'MMK' | 'Baht' | 'USDT'], payoutCurrency as 'MMK' | 'Baht' | 'USDT', payoutCurrency === 'MMK' ? 0 : 2)}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleRequestPayout}
                disabled={requesting || !payoutCurrency || !payoutAmount}
                className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {requesting ? t('panel.instructorRequestingPayout') : t('panel.instructorRequestPayout')}
              </button>
              <button
                onClick={() => {
                  setShowPayoutModal(false);
                  setPayoutAmount('');
                  setPayoutCurrency('');
                }}
                className="flex-1 rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
