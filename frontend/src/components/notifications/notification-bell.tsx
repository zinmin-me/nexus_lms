'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useNotifications } from '@/hooks/use-notifications';

/**
 * Map notification types to icon+colour combinations
 * for the small circle in each notification row.
 */
function typeIcon(type: string) {
  switch (type) {
    case 'enrollment_success':
    case 'new_enrollment':
      return { emoji: '🎓', bg: 'bg-emerald-100 dark:bg-emerald-900/40' };
    case 'payment_approved':
      return { emoji: '✅', bg: 'bg-green-100 dark:bg-green-900/40' };
    case 'payment_rejected':
      return { emoji: '❌', bg: 'bg-red-100 dark:bg-red-900/40' };
    case 'course_completed':
      return { emoji: '🏆', bg: 'bg-amber-100 dark:bg-amber-900/40' };
    case 'new_review':
      return { emoji: '⭐', bg: 'bg-yellow-100 dark:bg-yellow-900/40' };
    case 'course_approved':
      return { emoji: '✅', bg: 'bg-green-100 dark:bg-green-900/40' };
    case 'course_rejected':
      return { emoji: '🚫', bg: 'bg-red-100 dark:bg-red-900/40' };
    case 'payout_processed':
      return { emoji: '💰', bg: 'bg-emerald-100 dark:bg-emerald-900/40' };
    case 'payout_rejected':
      return { emoji: '💸', bg: 'bg-red-100 dark:bg-red-900/40' };
    case 'new_payment_request':
      return { emoji: '💳', bg: 'bg-blue-100 dark:bg-blue-900/40' };
    case 'new_publish_request':
      return { emoji: '📝', bg: 'bg-violet-100 dark:bg-violet-900/40' };
    case 'new_payout_request':
      return { emoji: '📤', bg: 'bg-orange-100 dark:bg-orange-900/40' };
    case 'new_user_registered':
      return { emoji: '👤', bg: 'bg-sky-100 dark:bg-sky-900/40' };
    default:
      return { emoji: '🔔', bg: 'bg-slate-100 dark:bg-slate-800' };
  }
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

interface NotificationBellProps {
  /** The base URL for the "See all" link, e.g. "/admin" or "/student" */
  basePath: string;
}

export function NotificationBell({ basePath }: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications(5);

  // Load notifications when dropdown opens
  useEffect(() => {
    if (open) fetchNotifications(1);
  }, [open, fetchNotifications]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const handleNotificationClick = useCallback(
    (n: { id: string; isRead: boolean; link?: string }) => {
      if (!n.isRead) markAsRead(n.id);
      setOpen(false);
      if (n.link) router.push(n.link);
    },
    [markAsRead, router],
  );

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50"
        aria-label="Notifications"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="fixed inset-x-0 top-14 z-50 mx-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mx-0 sm:mt-2 sm:w-[360px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead()}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                Mark all as read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[50vh] overflow-y-auto sm:max-h-[360px]">
            {loading && notifications.length === 0 && (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
              </div>
            )}

            {!loading && notifications.length === 0 && (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No notifications yet
              </div>
            )}

            {notifications.map((n) => {
              const icon = typeIcon(n.type);
              return (
                <button
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 sm:gap-3 sm:px-4 sm:py-3 ${
                    !n.isRead ? 'bg-indigo-50/50 dark:bg-indigo-950/20' : ''
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm sm:h-9 sm:w-9 ${icon.bg}`}
                  >
                    {icon.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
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
                      {!n.isRead && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {n.message}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                      {timeAgo(n.createdAt)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-200 dark:border-slate-700">
            <button
              onClick={() => {
                setOpen(false);
                router.push(`${basePath}/notifications`);
              }}
              className="block w-full py-2.5 text-center text-xs font-medium text-indigo-600 transition-colors hover:bg-slate-50 dark:text-indigo-400 dark:hover:bg-slate-800/60"
            >
              See all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
