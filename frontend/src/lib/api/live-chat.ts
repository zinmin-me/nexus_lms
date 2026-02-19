import { get, post, patch } from './client';

export interface LiveChatRoom {
  id: string;
  type: 'admin_instructor' | 'admin_student' | 'student_instructor';
  participantOneId: string;
  participantOne: {
    id: string;
    fullName?: string;
    email: string;
    role: string;
    profileImageUrl?: string;
  };
  participantTwoId: string;
  participantTwo: {
    id: string;
    fullName?: string;
    email: string;
    role: string;
    profileImageUrl?: string;
  };
  courseId?: string;
  lastMessageAt?: string;
  createdAt: string;
  unreadCount: number;
  lastMessage?: LiveChatMessageType;
}

export interface LiveChatMessageType {
  id: string;
  roomId: string;
  senderId: string;
  senderRole: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  sender?: {
    id: string;
    fullName?: string;
    email: string;
    profileImageUrl?: string;
  };
}

export interface ChatPartner {
  id: string;
  fullName?: string;
  email: string;
  role: string;
  profileImageUrl?: string;
}

export interface MessagesResponse {
  messages: LiveChatMessageType[];
  total: number;
  page: number;
  totalPages: number;
}

export const liveChatApi = {
  getRooms: () =>
    get<LiveChatRoom[]>('/live-chat/rooms'),

  createRoom: (targetUserId: string, type: string, courseId?: string) =>
    post<LiveChatRoom, { targetUserId: string; type: string; courseId?: string }>(
      '/live-chat/rooms',
      { targetUserId, type, courseId },
    ),

  sendMessage: (roomId: string, message: string) =>
    post<LiveChatMessageType, { message: string }>(
      `/live-chat/rooms/${roomId}/messages`,
      { message },
    ),

  getMessages: (roomId: string, page = 1, limit = 50) =>
    get<MessagesResponse>(
      `/live-chat/rooms/${roomId}/messages?page=${page}&limit=${limit}`,
    ),

  markAsRead: (roomId: string) =>
    patch<{ marked: number }, Record<string, never>>(
      `/live-chat/rooms/${roomId}/read`,
      {},
    ),

  getUnreadCount: () =>
    get<{ count: number }>('/live-chat/unread-count'),

  getPartners: () =>
    get<ChatPartner[]>('/live-chat/partners'),
};
