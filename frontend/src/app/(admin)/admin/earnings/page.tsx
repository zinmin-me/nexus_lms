'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { adminEarningsApi, type GlobalOverview, type InstructorSummary } from '@/lib/api/admin-earnings';
import { adminPayoutsApi, type AdminPayout } from '@/lib/api/admin-payouts';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useCurrency } from '@/hooks/use-currency';
import { formatCurrency } from '@/lib/utils/currency';

export default function AdminEarningsPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const { currency, precision } = useCurrency();
  const [overview, setOverview] = useState<GlobalOverview | null>(null);
  const [instructors, setInstructors] = useState<InstructorSummary[]>([]);
  const [payouts, setPayouts] = useState<AdminPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'instructors' | 'payouts'>('overview');
  const [payoutFilter, setPayoutFilter] = useState<'all' | 'requested' | 'approved' | 'paid'>('all');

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

  // Payout management state
  const [selectedPayout, setSelectedPayout] = useState<AdminPayout | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showPaidModal, setShowPaidModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [paidFormData, setPaidFormData] = useState({
    paymentMethod: 'bank_transfer' as 'bank_transfer' | 'paypal' | 'stripe' | 'other',
    paymentReference: '',
    notes: '',
  });
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const [overviewData, instructorsData, payoutsData] = await Promise.all([
          adminEarningsApi.getOverview(),
          adminEarningsApi.getInstructors(),
          adminPayoutsApi.getAll(),
        ]);
        setOverview(overviewData);
        setInstructors(instructorsData);
        setPayouts(payoutsData);
      } catch (err) {
        console.error('Failed to fetch earnings data:', err);
        toast.error('Failed to load earnings data');
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [user, authLoading]);

  const handleApprovePayout = async (payoutId: string) => {
    setProcessing(true);
    try {
      await adminPayoutsApi.approve(payoutId);
      toast.success(t('panel.payoutApproved'));
      setShowApproveModal(false);
      setSelectedPayout(null);
      // Refresh data
      const payoutsData = await adminPayoutsApi.getAll();
      setPayouts(payoutsData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('panel.failedToApprovePayout'));
    } finally {
      setProcessing(false);
    }
  };

  const handleMarkAsPaid = async () => {
    if (!selectedPayout) return;
    if (!paidFormData.paymentReference) {
      toast.error(t('panel.paymentReferenceRequired'));
      return;
    }

    setProcessing(true);
    try {
      await adminPayoutsApi.markAsPaid(selectedPayout.id, paidFormData);
      toast.success(t('panel.payoutMarkedAsPaid'));
      setShowPaidModal(false);
      setSelectedPayout(null);
      setPaidFormData({ paymentMethod: 'bank_transfer', paymentReference: '', notes: '' });
      // Refresh data
      const payoutsData = await adminPayoutsApi.getAll();
      setPayouts(payoutsData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('panel.failedToMarkPayoutAsPaid'));
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectPayout = async () => {
    if (!selectedPayout) return;
    if (!rejectReason.trim()) {
      toast.error(t('panel.rejectionReasonRequired'));
      return;
    }

    setProcessing(true);
    try {
      await adminPayoutsApi.reject(selectedPayout.id, { reason: rejectReason });
      toast.success(t('panel.payoutRejected'));
      setShowRejectModal(false);
      setSelectedPayout(null);
      setRejectReason('');
      // Refresh data
      const payoutsData = await adminPayoutsApi.getAll();
      setPayouts(payoutsData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('panel.failedToRejectPayout'));
    } finally {
      setProcessing(false);
    }
  };

  const filteredPayouts = payouts.filter((p) => {
    if (payoutFilter === 'all') return true;
    return p.status === payoutFilter;
  });

  const getStatusBadge = (status: string) => {
    const styles = {
      requested: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      approved: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      paid: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
      cancelled: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',
    };
    return (
      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${styles[status as keyof typeof styles] || ''}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (authLoading || loading) {
    return <div className="text-center py-8">Loading earnings data...</div>;
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
        {t('panel.instructorEarningsManagement')}
      </h1>

      {/* Tabs */}
      <div className="mb-6 border-b border-slate-200 dark:border-slate-800">
        <nav className="-mb-px flex overflow-x-auto space-x-4 sm:space-x-8">
          {(['overview', 'instructors', 'payouts'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap border-b-2 px-1 py-4 text-sm font-medium capitalize ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
              }`}
            >
              {tab === 'overview' ? t('panel.globalOverview') : tab === 'instructors' ? t('panel.instructors') : t('panel.payoutManagement')}
            </button>
          ))}
        </nav>
      </div>

      {/* Global Overview Tab */}
      {activeTab === 'overview' && overview && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t('panel.totalPlatformRevenue')}
            </p>
            <div className="mt-2 space-y-1 text-sm font-bold text-green-600 dark:text-green-400">
              {renderUsedCurrencies(overview.totalPlatformRevenueByCurrency) || '-'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t('panel.totalInstructorLiabilities')}
            </p>
            <div className="mt-2 space-y-1 text-sm font-bold text-blue-600 dark:text-blue-400">
              {renderUsedCurrencies(overview.totalInstructorLiabilitiesByCurrency) || '-'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t('panel.paidEarnings')}
            </p>
            <div className="mt-2 space-y-1 text-sm font-bold text-green-600 dark:text-green-400">
              {renderUsedCurrencies(overview.paidEarningsByCurrency) || '-'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t('panel.pendingEarnings')}
            </p>
            <div className="mt-2 space-y-1 text-sm font-bold text-yellow-600 dark:text-yellow-400">
              {renderUsedCurrencies(overview.pendingEarningsByCurrency) || '-'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t('panel.totalPayouts')}
            </p>
            <div className="mt-2 space-y-1 text-sm font-bold text-purple-600 dark:text-purple-400">
              {renderUsedCurrencies(overview.totalPayoutsByCurrency) || '-'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t('panel.pendingPayouts')}
            </p>
            <div className="mt-2 space-y-1 text-sm font-bold text-orange-600 dark:text-orange-400">
              {renderUsedCurrencies(overview.pendingPayoutsByCurrency) || '-'}
            </div>
          </div>
        </div>
      )}

      {/* Instructors Tab */}
      {activeTab === 'instructors' && (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 shadow-sm dark:border-slate-800 lg:block">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructor')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.totalEarned')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.paidAmount')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.pendingPayout')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.availableBalance')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {instructors.map((instructor) => (
                  <tr key={instructor.instructorId} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3.5 text-sm">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-50">
                          {instructor.instructorName}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {instructor.instructorEmail}
                        </p>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {renderUsedCurrencies(instructor.totalEarnedByCurrency) || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-green-600 dark:text-green-400">
                      {renderUsedCurrencies(instructor.paidAmountByCurrency) || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-yellow-600 dark:text-yellow-400">
                      {renderUsedCurrencies(instructor.pendingPayoutByCurrency) || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-blue-600 dark:text-blue-400">
                      {renderUsedCurrencies(instructor.availableBalanceByCurrency) || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-4 lg:hidden">
            {instructors.length === 0 ? (
              <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                {t('panel.noInstructorsFound')}
              </div>
            ) : (
              instructors.map((instructor) => (
                <div
                  key={instructor.instructorId}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="mb-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                    <p className="font-medium text-slate-900 dark:text-slate-50">
                      {instructor.instructorName}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {instructor.instructorEmail}
                    </p>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.totalEarned')}:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-50">
                        {renderUsedCurrencies(instructor.totalEarnedByCurrency) || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.paidAmount')}:</span>
                      <span className="text-green-600 dark:text-green-400">
                        {renderUsedCurrencies(instructor.paidAmountByCurrency) || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.pendingPayout')}:</span>
                      <span className="text-yellow-600 dark:text-yellow-400">
                        {renderUsedCurrencies(instructor.pendingPayoutByCurrency) || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.availableBalance')}:</span>
                      <span className="text-blue-600 dark:text-blue-400">
                        {renderUsedCurrencies(instructor.availableBalanceByCurrency) || '-'}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Payouts Tab */}
      {activeTab === 'payouts' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(['all', 'requested', 'approved', 'paid'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setPayoutFilter(filter)}
                className={`rounded-md px-3 py-1 text-sm font-medium capitalize ${
                  payoutFilter === filter
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {filter === 'all' ? t('panel.all') :
                 filter === 'requested' ? t('panel.requested') :
                 filter === 'approved' ? t('panel.approved') :
                 filter === 'paid' ? t('panel.paid') :
                 filter}
              </button>
            ))}
          </div>

          {/* Mobile/Tablet Card Layout */}
          <div className="space-y-4 lg:hidden">
            {filteredPayouts.length === 0 ? (
              <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                No payouts found
              </div>
            ) : (
              filteredPayouts.map((payout) => (
                <div
                  key={payout.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900 dark:text-slate-50">
                        {payout.instructorName}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {payout.instructorEmail}
                      </p>
                    </div>
                    {getStatusBadge(payout.status)}
                  </div>
                  <div className="mb-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.amount')}:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-50">
                        {payout.amountByCurrency
                          ? renderUsedCurrencies(payout.amountByCurrency) || '-'
                          : formatCurrency(payout.amount, currency, precision)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{t('panel.date')}:</span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {format(new Date(payout.createdAt), 'MMM dd, yyyy')}
                      </span>
                    </div>
                    {payout.paymentMethod && (
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{t('panel.paymentMethod')}:</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {payout.paymentMethod}
                        </span>
                      </div>
                    )}
                    {payout.paymentReference && (
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{t('panel.reference')}:</span>
                        <span className="break-all font-mono text-slate-700 dark:text-slate-300">
                          {payout.paymentReference}
                        </span>
                      </div>
                    )}
                  </div>
                  {(payout.status === 'requested' || payout.status === 'approved') && (
                    <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                      {payout.status === 'requested' && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedPayout(payout);
                              setShowApproveModal(true);
                            }}
                            className="rounded-md bg-green-50 px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-300 dark:hover:bg-green-900/50"
                          >
                            {t('panel.approve')}
                          </button>
                          <button
                            onClick={() => {
                              setSelectedPayout(payout);
                              setShowRejectModal(true);
                            }}
                            className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50"
                          >
                            {t('panel.reject')}
                          </button>
                        </>
                      )}
                      {payout.status === 'approved' && (
                        <button
                          onClick={() => {
                            setSelectedPayout(payout);
                            setShowPaidModal(true);
                          }}
                          className="col-span-2 rounded-md bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"
                        >
                          Mark as Paid
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 shadow-sm dark:border-slate-800 lg:block">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.date')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.instructor')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.amount')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.status')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.paymentMethod')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.reference')}
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('panel.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {filteredPayouts.map((payout) => (
                  <tr key={payout.id}>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-900 dark:text-slate-50">
                      {format(new Date(payout.createdAt), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-50">
                          {payout.instructorName}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {payout.instructorEmail}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {payout.amountByCurrency
                        ? renderUsedCurrencies(payout.amountByCurrency) || '-'
                        : formatCurrency(payout.amount, currency, precision)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm">
                      {getStatusBadge(payout.status)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                      {payout.paymentMethod || '-'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-mono text-slate-600 dark:text-slate-400">
                      {payout.paymentReference || '-'}
                    </td>
                    <td className="flex justify-end gap-2 whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                      {payout.status === 'requested' && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedPayout(payout);
                              setShowApproveModal(true);
                            }}
                            className="text-green-600 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300"
                          >
                            {t('panel.approve')}
                          </button>
                          <button
                            onClick={() => {
                              setSelectedPayout(payout);
                              setShowRejectModal(true);
                            }}
                            className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                          >
                            {t('panel.reject')}
                          </button>
                        </>
                      )}
                      {payout.status === 'approved' && (
                        <button
                          onClick={() => {
                            setSelectedPayout(payout);
                            setShowPaidModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                        >
                          Mark as Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredPayouts.length === 0 && (
              <div className="py-12 text-center text-slate-600 dark:text-slate-400">
                No payouts found
              </div>
            )}
          </div>
        </div>
      )}

      {/* Approve Payout Modal */}
      {showApproveModal && selectedPayout && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {t('panel.approve')} {t('panel.payouts')}
            </h2>
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
              Are you sure you want to approve this payout of ${selectedPayout.amount.toFixed(2)} to {selectedPayout.instructorName}?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => handleApprovePayout(selectedPayout.id)}
                disabled={processing}
                className="flex-1 rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                {processing ? t('panel.approving') : t('panel.approve')}
              </button>
              <button
                onClick={() => {
                  setShowApproveModal(false);
                  setSelectedPayout(null);
                }}
                className="flex-1 rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark as Paid Modal */}
      {showPaidModal && selectedPayout && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              Mark Payout as Paid
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.paymentMethod')} *
                </label>
                <select
                  value={paidFormData.paymentMethod}
                  onChange={(e) => setPaidFormData((prev) => ({ ...prev, paymentMethod: e.target.value as any }))}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="paypal">PayPal</option>
                  <option value="stripe">Stripe</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.reference')} *
                </label>
                <input
                  type="text"
                  required
                  value={paidFormData.paymentReference}
                  onChange={(e) => setPaidFormData((prev) => ({ ...prev, paymentReference: e.target.value }))}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  placeholder="Transaction ID, Reference Number, etc."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Notes (Optional)
                </label>
                <textarea
                  value={paidFormData.notes}
                  onChange={(e) => setPaidFormData((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={3}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                />
              </div>
            </div>
            <div className="mt-6 flex gap-2">
              <button
                onClick={handleMarkAsPaid}
                disabled={processing}
                className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {processing ? t('panel.saving') : 'Mark as Paid'}
              </button>
              <button
                onClick={() => {
                  setShowPaidModal(false);
                  setSelectedPayout(null);
                  setPaidFormData({ paymentMethod: 'bank_transfer', paymentReference: '', notes: '' });
                }}
                className="flex-1 rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Payout Modal */}
      {showRejectModal && selectedPayout && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 sm:py-8">
          <div className="my-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-50">
              {t('panel.reject')} {t('panel.payouts')}
            </h2>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t('panel.rejectionReason')} *
              </label>
              <textarea
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                placeholder="Enter reason for rejection"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleRejectPayout}
                disabled={processing || !rejectReason.trim()}
                className="flex-1 rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {processing ? t('panel.suspending') : t('panel.reject')}
              </button>
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setSelectedPayout(null);
                  setRejectReason('');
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
