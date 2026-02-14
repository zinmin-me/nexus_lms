'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getNotifications,
  getUnreadCount,
  markAsRead as markAsReadApi,
  markAllAsRead as markAllAsReadApi,
  deleteNotification as deleteNotificationApi,
  deleteAllNotifications as deleteAllNotificationsApi,
  type Notification,
  type PaginatedNotifications,
} from '@/lib/api/notifications';

const POLL_INTERVAL = 30_000; // 30 seconds

export function useNotifications(pageSize = 20) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Fetch unread count ─────────────────────────────────────────────
  const fetchUnreadCount = useCallback(async () => {
    try {
      const { count } = await getUnreadCount();
      setUnreadCount(count);
    } catch {
      // silently fail – user may not be authenticated yet
    }
  }, []);

  // ── Fetch notifications page ───────────────────────────────────────
  const fetchNotifications = useCallback(
    async (p = 1) => {
      setLoading(true);
      try {
        const result: PaginatedNotifications = await getNotifications(p, pageSize);
        setNotifications(result.data);
        setTotalPages(result.totalPages);
        setTotal(result.total);
        setPage(result.page);
      } catch {
        // fail silently
      } finally {
        setLoading(false);
      }
    },
    [pageSize],
  );

  // ── Mark as read ───────────────────────────────────────────────────
  const markAsRead = useCallback(
    async (id: string) => {
      try {
        await markAsReadApi(id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // fail silently
      }
    },
    [],
  );

  // ── Mark all as read ───────────────────────────────────────────────
  const markAllAsRead = useCallback(async () => {
    try {
      await markAllAsReadApi();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // fail silently
    }
  }, []);

  // ── Delete one ─────────────────────────────────────────────────────
  const deleteNotification = useCallback(
    async (id: string) => {
      try {
        await deleteNotificationApi(id);
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        setTotal((t) => Math.max(0, t - 1));
      } catch {
        // fail silently
      }
    },
    [],
  );

  // ── Delete all ─────────────────────────────────────────────────────
  const deleteAll = useCallback(async () => {
    try {
      await deleteAllNotificationsApi();
      setNotifications([]);
      setUnreadCount(0);
      setTotal(0);
    } catch {
      // fail silently
    }
  }, []);

  // ── Pagination helpers ─────────────────────────────────────────────
  const goToPage = useCallback(
    (p: number) => {
      fetchNotifications(p);
    },
    [fetchNotifications],
  );

  // ── Polling ────────────────────────────────────────────────────────
  useEffect(() => {
    fetchUnreadCount();
    pollRef.current = setInterval(fetchUnreadCount, POLL_INTERVAL);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchUnreadCount]);

  return {
    notifications,
    unreadCount,
    loading,
    page,
    totalPages,
    total,
    fetchNotifications,
    fetchUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAll,
    goToPage,
  };
}
