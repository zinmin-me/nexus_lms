'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useNotifications } from '@/hooks/use-notifications';

function typeIcon(type: string) {
  switch (type) {
    case 'enrollment_success':
    case 'new_enrollment':
      return { emoji: '🎓', bg: 'bg-emerald-100 dark:bg-emerald-900/40', label: 'Enrollment' };
    case 'payment_approved':
      return { emoji: '✅', bg: 'bg-green-100 dark:bg-green-900/40', label: 'Payment Approved' };
    case 'payment_rejected':
      return { emoji: '❌', bg: 'bg-red-100 dark:bg-red-900/40', label: 'Payment Rejected' };
    case 'course_completed':
      return { emoji: '🏆', bg: 'bg-amber-100 dark:bg-amber-900/40', label: 'Completed' };
    case 'new_review':
      return { emoji: '⭐', bg: 'bg-yellow-100 dark:bg-yellow-900/40', label: 'Review' };
    case 'course_approved':
      return { emoji: '✅', bg: 'bg-green-100 dark:bg-green-900/40', label: 'Approved' };
    case 'course_rejected':
      return { emoji: '🚫', bg: 'bg-red-100 dark:bg-red-900/40', label: 'Rejected' };
    case 'payout_processed':
      return { emoji: '💰', bg: 'bg-emerald-100 dark:bg-emerald-900/40', label: 'Payout' };
    case 'payout_rejected':
      return { emoji: '💸', bg: 'bg-red-100 dark:bg-red-900/40', label: 'Payout Rejected' };
    case 'new_payment_request':
      return { emoji: '💳', bg: 'bg-blue-100 dark:bg-blue-900/40', label: 'Payment Request' };
    case 'new_publish_request':
      return { emoji: '📝', bg: 'bg-violet-100 dark:bg-violet-900/40', label: 'Publish Request' };
    case 'new_payout_request':
      return { emoji: '📤', bg: 'bg-orange-100 dark:bg-orange-900/40', label: 'Payout Request' };
    case 'new_user_registered':
      return { emoji: '👤', bg: 'bg-sky-100 dark:bg-sky-900/40', label: 'New User' };
    default:
      return { emoji: '🔔', bg: 'bg-slate-100 dark:bg-slate-800', label: 'System' };
  }
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();

  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} minutes ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} hours ago`;
  if (diff < 172_800_000) return 'Yesterday';

  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationsPageContent() {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const {
    notifications,
    unreadCount,
    loading,
    page,
    totalPages,
    total,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAll,
    goToPage,
  } = useNotifications(15);

  useEffect(() => {
    fetchNotifications(1);
  }, [fetchNotifications]);

  const displayed = filter === 'unread'
    ? notifications.filter((n) => !n.isRead)
    : notifications;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {total} notification{total !== 1 ? 's' : ''}{' '}
            {unreadCount > 0 && (
              <span className="font-medium text-indigo-600 dark:text-indigo-400">
                ({unreadCount} unread)
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Mark all as read
            </button>
          )}
          {total > 0 && (
            <button
              onClick={deleteAll}
              className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/40 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        {(['all', 'unread'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              filter === f
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {f}
            {f === 'unread' && unreadCount > 0 && (
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-500 px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Notifications list */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        {loading && displayed.length === 0 && (
          <div className="flex items-center justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          </div>
        )}

        {!loading && displayed.length === 0 && (
          <div className="py-16 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-2xl dark:bg-slate-800">
              🔔
            </div>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
          </div>
        )}

        {displayed.map((n, idx) => {
          const icon = typeIcon(n.type);
          return (
            <div
              key={n.id}
              className={`flex items-start gap-3 border-b border-slate-100 px-4 py-4 transition-colors last:border-b-0 sm:gap-4 sm:px-6 dark:border-slate-800 ${
                !n.isRead
                  ? 'bg-indigo-50/40 dark:bg-indigo-950/15'
                  : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
              }`}
            >
              {/* Icon */}
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${icon.bg}`}
              >
                {icon.emoji}
              </div>

              {/* Content */}
              <div
                className="min-w-0 flex-1 cursor-pointer"
                onClick={() => {
                  if (!n.isRead) markAsRead(n.id);
                  if (n.link) router.push(n.link);
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p
                    className={`text-sm leading-snug ${
                      !n.isRead
                        ? 'font-semibold text-slate-900 dark:text-white'
                        : 'font-medium text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {n.title}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-indigo-500" />
                    )}
                    <span className="hidden text-[11px] text-slate-400 sm:inline dark:text-slate-500">
                      {formatDate(n.createdAt)}
                    </span>
                  </div>
                </div>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                  {n.message}
                </p>
                <div className="mt-1.5 flex items-center gap-3">
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    {icon.label}
                  </span>
                  <span className="text-[11px] text-slate-400 sm:hidden dark:text-slate-500">
                    {formatDate(n.createdAt)}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex shrink-0 flex-col items-center gap-1">
                {!n.isRead && (
                  <button
                    onClick={() => markAsRead(n.id)}
                    title="Mark as read"
                    className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </button>
                )}
                <button
                  onClick={() => deleteNotification(n.id)}
                  title="Delete"
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Previous
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
