'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  manualPaymentsApi,
  type ManualPayment,
} from '@/lib/api/manual-payments';

export default function TopUpHistoryPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [payments, setPayments] = useState<ManualPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('all');

  useEffect(() => {
    if (authLoading || !user) return;

    const fetchPayments = async () => {
      try {
        setLoading(true);
        const data = await manualPaymentsApi.getMyPayments();
        setPayments(data);
      } catch (err) {
        console.error('Failed to fetch payments:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchPayments();
  }, [user, authLoading]);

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

  const filteredPayments =
    filter === 'all'
      ? payments
      : payments.filter((p) => p.status === filter);

  if (authLoading || loading) {
    return <div className="text-center">Loading...</div>;
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900 dark:text-slate-50 sm:text-3xl">
        Top Up History
      </h1>

      <div className="mb-6 flex flex-wrap gap-2">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-md px-3 py-1 text-sm font-medium ${
              filter === f
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full rounded-xl border border-slate-200 dark:border-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-900">
            <tr>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Date
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Bank
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Amount
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Transaction ID
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Status
              </th>
              <th className="px-5 py-3.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Notes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {filteredPayments.map((payment) => (
              <tr
                key={payment.id}
                className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                  {new Date(payment.createdAt).toLocaleDateString()}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  {payment.bankName || 'N/A'}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                  ${payment.amount.toFixed(2)}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm font-mono text-slate-600 dark:text-slate-400">
                  {payment.transactionId}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                  {getStatusBadge(payment.status)}
                </td>
                <td className="px-5 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                  {payment.rejectionReason && (
                    <div className="text-red-600 dark:text-red-400">
                      Rejected: {payment.rejectionReason}
                    </div>
                  )}
                  {payment.status === 'approved' && (
                    <div className="text-green-600 dark:text-green-400">
                      Approved
                    </div>
                  )}
                  {payment.status === 'pending' && (
                    <div className="text-yellow-600 dark:text-yellow-400">
                      Pending review
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 lg:hidden">
        {filteredPayments.map((payment) => (
          <div
            key={payment.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm text-slate-600 dark:text-slate-400">
                {new Date(payment.createdAt).toLocaleDateString()}
              </span>
              {getStatusBadge(payment.status)}
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-slate-500 dark:text-slate-400">Bank</span>
              <span className="text-right text-slate-900 dark:text-slate-50">
                {payment.bankName || 'N/A'}
              </span>
              <span className="text-slate-500 dark:text-slate-400">Amount</span>
              <span className="text-right font-semibold text-slate-900 dark:text-slate-50">
                ${payment.amount.toFixed(2)}
              </span>
              <span className="text-slate-500 dark:text-slate-400">Transaction ID</span>
              <span className="text-right font-mono text-slate-600 dark:text-slate-400">
                {payment.transactionId}
              </span>
            </div>
            <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              {payment.rejectionReason && (
                <div className="text-sm text-red-600 dark:text-red-400">
                  Rejected: {payment.rejectionReason}
                </div>
              )}
              {payment.status === 'approved' && (
                <div className="text-sm text-green-600 dark:text-green-400">
                  Approved
                </div>
              )}
              {payment.status === 'pending' && (
                <div className="text-sm text-yellow-600 dark:text-yellow-400">
                  Pending review
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {filteredPayments.length === 0 && (
        <div className="py-12 text-center text-slate-600 dark:text-slate-400">
          No top-up requests found
        </div>
      )}
    </div>
  );
}
