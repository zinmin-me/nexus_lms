'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import {
  manualPaymentsApi,
  type ManualPayment,
} from '@/lib/api/manual-payments';
import { formatCurrency } from '@/lib/utils/currency';

export default function AdminPaymentsPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [payments, setPayments] = useState<ManualPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedPayment, setSelectedPayment] = useState<ManualPayment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;

    const fetchPayments = async () => {
      try {
        setLoading(true);
        const status = filter === 'all' ? undefined : filter;
        const data = await manualPaymentsApi.getAllPayments({ status });
        setPayments(data);
      } catch (err) {
        console.error('Failed to fetch payments:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchPayments();
  }, [user, authLoading, filter]);

  const handleOpenModal = (payment: ManualPayment, type: 'approve' | 'reject') => {
    setSelectedPayment(payment);
    setActionType(type);
    setIsModalOpen(true);
    setNotes('');
    setRejectionReason('');
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedPayment(null);
    setActionType(null);
    setNotes('');
    setRejectionReason('');
  };

  const handleApprove = async () => {
    if (!selectedPayment) return;

    setProcessing(true);
    try {
      await manualPaymentsApi.approvePayment(selectedPayment.id, notes || undefined);
      handleCloseModal();
      // Refresh payments
      const status = filter === 'all' ? undefined : filter;
      const data = await manualPaymentsApi.getAllPayments({ status });
      setPayments(data);
    } catch (err) {
      console.error('Failed to approve payment:', err);
      alert(err instanceof Error ? err.message : t('panel.failedToApprovePayment'));
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedPayment || !rejectionReason.trim()) {
      alert(t('panel.rejectionReasonRequired'));
      return;
    }

    setProcessing(true);
    try {
      await manualPaymentsApi.rejectPayment(
        selectedPayment.id,
        rejectionReason,
        notes || undefined,
      );
      handleCloseModal();
      // Refresh payments
      const status = filter === 'all' ? undefined : filter;
      const data = await manualPaymentsApi.getAllPayments({ status });
      setPayments(data);
    } catch (err) {
      console.error('Failed to reject payment:', err);
      alert(err instanceof Error ? err.message : t('panel.failedToRejectPayment'));
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-50 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      approved: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
      rejected: 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    };
    const dots = {
      pending: 'bg-yellow-500',
      approved: 'bg-emerald-500',
      rejected: 'bg-red-500',
    };
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status as keyof typeof styles] || ''}`}>
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${dots[status as keyof typeof dots] || 'bg-slate-400'}`} />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (authLoading || loading) {
    return <div>Loading payments...</div>;
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          {t('panel.manualPaymentReview')}
        </h1>
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${
                filter === f
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {f === 'all' ? t('panel.all') :
               f === 'pending' ? t('panel.pending') :
               f === 'approved' ? t('panel.approved') :
               t('panel.rejected')}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-900">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.student')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Bank
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.amount')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.transactionId')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.date')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.status')}
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('panel.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {payments.map((payment) => (
                <tr key={payment.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                    {payment.studentName || payment.studentEmail || 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                    {payment.bankName || 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {formatCurrency(
                      payment.amount,
                      payment.currency || 'USDT',
                      payment.currency === 'MMK' ? 0 : 2,
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm font-mono text-slate-600 dark:text-slate-400">
                    {payment.transactionId}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                    {new Date(payment.transactionDate).toLocaleDateString()}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                    {getStatusBadge(payment.status)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                    {payment.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleOpenModal(payment, 'approve')}
                          className="rounded-md bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700"
                        >
                          {t('panel.approve')}
                        </button>
                        <button
                          onClick={() => handleOpenModal(payment, 'reject')}
                          className="rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          {t('panel.reject')}
                        </button>
                        <button
                          onClick={() => {
                            setSelectedPayment(payment);
                            setIsModalOpen(true);
                            setActionType(null);
                          }}
                          className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          {t('panel.view')}
                        </button>
                      </div>
                    )}
                    {payment.status !== 'pending' && (
                      <button
                        onClick={() => {
                          setSelectedPayment(payment);
                          setIsModalOpen(true);
                          setActionType(null);
                        }}
                        className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        {t('panel.view')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="lg:hidden space-y-4">
        {payments.map((payment) => (
          <div
            key={payment.id}
            className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-50">
                {payment.studentName || payment.studentEmail || 'N/A'}
              </span>
              {getStatusBadge(payment.status)}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-4 pb-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Bank</span>
                <p className="text-sm text-slate-900 dark:text-slate-50">{payment.bankName || 'N/A'}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">{t('panel.amount')}</span>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {formatCurrency(
                    payment.amount,
                    payment.currency || 'USDT',
                    payment.currency === 'MMK' ? 0 : 2,
                  )}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">{t('panel.transactionId')}</span>
                <p className="text-sm font-mono text-slate-900 dark:text-slate-50 break-all">{payment.transactionId}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">{t('panel.date')}</span>
                <p className="text-sm text-slate-900 dark:text-slate-50">
                  {new Date(payment.transactionDate).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="border-t border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap gap-2">
              {payment.status === 'pending' && (
                <>
                  <button
                    onClick={() => handleOpenModal(payment, 'approve')}
                    className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
                  >
                    {t('panel.approve')}
                  </button>
                  <button
                    onClick={() => handleOpenModal(payment, 'reject')}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    {t('panel.reject')}
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setSelectedPayment(payment);
                  setIsModalOpen(true);
                  setActionType(null);
                }}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {t('panel.view')}
              </button>
            </div>
          </div>
        ))}
      </div>

      {payments.length === 0 && (
        <div className="py-12 text-center text-slate-600 dark:text-slate-400">
          {t('panel.noPaymentsFound')}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                {t('panel.paymentDetails')}
              </h2>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.student')}
                </label>
                <p className="text-slate-900 dark:text-slate-50">
                  {selectedPayment.studentName || selectedPayment.studentEmail || 'N/A'}
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.amount')}
                </label>
                <p className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {formatCurrency(
                    selectedPayment.amount,
                    selectedPayment.currency || 'USDT',
                    selectedPayment.currency === 'MMK' ? 0 : 2,
                  )}
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.bankName')}
                </label>
                <p className="text-slate-900 dark:text-slate-50">
                  {selectedPayment.bankName || 'N/A'}
                  {selectedPayment.currency === 'USDT' && selectedPayment.bankNetwork && (
                    <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">
                      ({selectedPayment.bankNetwork})
                    </span>
                  )}
                </p>
              </div>

              {selectedPayment.bankAccountNumber && (
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.accountNumber')}
                  </label>
                  <p className="font-mono text-slate-900 dark:text-slate-50">
                    {selectedPayment.bankAccountNumber}
                  </p>
                </div>
              )}

              {selectedPayment.bankAccountHolder && selectedPayment.currency !== 'USDT' && (
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.accountHolder')}
                  </label>
                  <p className="text-slate-900 dark:text-slate-50">
                    {selectedPayment.bankAccountHolder}
                  </p>
                </div>
              )}

              {selectedPayment.currency && (
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Currency
                  </label>
                  <p className="text-slate-900 dark:text-slate-50">
                    {selectedPayment.currency}
                    {selectedPayment.currency === 'USDT' && selectedPayment.network && (
                      <span className="ml-2 text-sm text-slate-500 dark:text-slate-400">
                        ({selectedPayment.network})
                      </span>
                    )}
                  </p>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('panel.transactionId')}
                </label>
                <p className="font-mono text-slate-900 dark:text-slate-50">
                  {selectedPayment.transactionId}
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Transaction Date
                </label>
                <p className="text-slate-900 dark:text-slate-50">
                  {new Date(selectedPayment.transactionDate).toLocaleString()}
                </p>
              </div>

              {selectedPayment.screenshotUrl && (
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Screenshot
                  </label>
                  <img
                    src={`http://localhost:3001${selectedPayment.screenshotUrl}`}
                    alt="Payment screenshot"
                    className="mt-2 max-h-64 rounded-md border border-slate-300 dark:border-slate-700"
                  />
                </div>
              )}

              {selectedPayment.status !== 'pending' && selectedPayment.rejectionReason && (
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.rejectionReason')}
                  </label>
                  <p className="text-red-600 dark:text-red-400">
                    {selectedPayment.rejectionReason}
                  </p>
                </div>
              )}

              {selectedPayment.adminNotes && (
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Admin Notes
                  </label>
                  <p className="text-slate-900 dark:text-slate-50">
                    {selectedPayment.adminNotes}
                  </p>
                </div>
              )}

              {actionType === 'approve' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.approvalNotes')}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  />
                  <button
                    onClick={handleApprove}
                    disabled={processing}
                    className="mt-4 rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    {processing ? t('panel.saving') : t('panel.approve')}
                  </button>
                </div>
              )}

              {actionType === 'reject' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t('panel.rejectionReason')} *
                  </label>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={3}
                    required
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  />
                  <label className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Notes (optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                  />
                  <button
                    onClick={handleReject}
                    disabled={processing || !rejectionReason.trim()}
                    className="mt-4 rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {processing ? t('panel.saving') : t('panel.reject')}
                  </button>
                </div>
              )}

              {!actionType && (
                <div className="flex gap-2">
                  {selectedPayment.status === 'pending' && (
                    <>
                      <button
                        onClick={() => setActionType('approve')}
                        className="rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                      >
                        {t('panel.approve')}
                      </button>
                      <button
                        onClick={() => setActionType('reject')}
                        className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                      >
                        {t('panel.reject')}
                      </button>
                    </>
                  )}
                  <button
                    onClick={handleCloseModal}
                    className="rounded-md bg-slate-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
