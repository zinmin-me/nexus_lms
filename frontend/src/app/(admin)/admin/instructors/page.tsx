'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import Link from 'next/link';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import {
  adminInstructorsApi,
  type AdminInstructorListItem,
} from '@/lib/api/admin-instructors';

export default function AdminInstructorsPage() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [rows, setRows] = useState<AdminInstructorListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    void fetchData();
  }, [authLoading, isAuthenticated]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await adminInstructorsApi.list();
      setRows(data);
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load instructors';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSuspend = async (instructorId: string) => {
    const reason = window.prompt(t('panel.enterSuspensionReason'));
    if (!reason || !reason.trim()) {
      toast.error(t('panel.suspensionReasonRequired'));
      return;
    }
    try {
      setProcessingId(instructorId);
      await adminInstructorsApi.suspend(instructorId, reason.trim());
      toast.success(t('panel.instructorSuspended'));
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('panel.failedToSuspendInstructor'),
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleActivate = async (instructorId: string) => {
    try {
      setProcessingId(instructorId);
      await adminInstructorsApi.activate(instructorId);
      toast.success(t('panel.instructorActivated'));
      await fetchData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('panel.failedToActivateInstructor'),
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-50">
            {t('panel.instructorsManagement')}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            {t('panel.instructorsManagementDesc')}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-12 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t('common.loading')}
          </p>
        </div>
      ) : error ? (
        <div className="rounded-xl border-2 border-red-200 bg-white px-5 py-4 shadow-sm dark:border-red-900/50 dark:bg-slate-900">
          <p className="text-red-600 dark:text-red-400">Error: {error}</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-center text-slate-600 dark:text-slate-400">
            {t('panel.noInstructorsFound')}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:block">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.name')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.email')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.status')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.courses')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.totalEarnings')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.platformCommission')}
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.joined')}
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t('panel.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-900 dark:text-slate-50">
                      <Link
                        href={`/admin/instructors/${row.id}`}
                        className="text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                      {row.email}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          row.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            row.status === 'active'
                              ? 'bg-emerald-500'
                              : 'bg-red-500'
                          }`}
                        />
                        {row.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                      {row.coursesCount}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                      ${row.totalEarnings.toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                      {row.platformCommission.toFixed(2)}%
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-sm text-slate-700 dark:text-slate-300">
                      {format(new Date(row.joinedAt), 'MMM d, yyyy')}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm">
                      {row.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => handleSuspend(row.id)}
                          disabled={processingId === row.id}
                          className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {t('panel.suspend')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleActivate(row.id)}
                          disabled={processingId === row.id}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {t('panel.activate')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="flex flex-col gap-4 lg:hidden">
            {rows.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <Link
                    href={`/admin/instructors/${row.id}`}
                    className="text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {row.name}
                  </Link>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      row.status === 'active'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        row.status === 'active' ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                    />
                    {row.status}
                  </span>
                </div>
                <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
                  {row.email}
                </p>
                <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t('panel.courses')}:
                    </span>{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {row.coursesCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t('panel.totalEarnings')}:
                    </span>{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      ${row.totalEarnings.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t('panel.platformCommission')}:
                    </span>{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {row.platformCommission.toFixed(2)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">
                      {t('panel.joined')}:
                    </span>{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {format(new Date(row.joinedAt), 'MMM d, yyyy')}
                    </span>
                  </div>
                </div>
                {row.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => handleSuspend(row.id)}
                    disabled={processingId === row.id}
                    className="w-full rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {t('panel.suspend')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleActivate(row.id)}
                    disabled={processingId === row.id}
                    className="w-full rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {t('panel.activate')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}


