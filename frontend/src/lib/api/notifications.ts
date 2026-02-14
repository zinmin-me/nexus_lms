import { get, patch, del } from './client';

// ── Types ──────────────────────────────────────────────────────────────────

export interface Notification {
  id: string;
  userId: string;
  role: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  relatedEntityId?: string;
  createdAt: string;
}

export interface PaginatedNotifications {
  data: Notification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UnreadCountResponse {
  count: number;
}

// ── API Calls ──────────────────────────────────────────────────────────────

export function getNotifications(
  page = 1,
  limit = 20,
  unreadOnly = false,
): Promise<PaginatedNotifications> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (unreadOnly) params.set('unreadOnly', 'true');
  return get<PaginatedNotifications>(`/notifications?${params.toString()}`);
}

export function getUnreadCount(): Promise<UnreadCountResponse> {
  return get<UnreadCountResponse>('/notifications/unread-count');
}

export function markAsRead(notificationId: string): Promise<Notification> {
  return patch<Notification, Record<string, never>>(`/notifications/${notificationId}/read`, {});
}

export function markAllAsRead(): Promise<{ success: boolean }> {
  return patch<{ success: boolean }, Record<string, never>>('/notifications/read-all', {});
}

export function deleteNotification(notificationId: string): Promise<{ success: boolean }> {
  return del<{ success: boolean }>(`/notifications/${notificationId}`);
}

export function deleteAllNotifications(): Promise<{ success: boolean }> {
  return del<{ success: boolean }>('/notifications');
}
