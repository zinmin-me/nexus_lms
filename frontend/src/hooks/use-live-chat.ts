'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSocket } from '@/contexts/socket-context';
import {
  liveChatApi,
  type LiveChatRoom,
  type LiveChatMessageType,
  type ChatPartner,
} from '@/lib/api/live-chat';

interface TypingUser {
  userId: string;
  roomId: string;
}

export function useLiveChat() {
  const { socket, isConnected, onlineUsers } = useSocket();
  const [rooms, setRooms] = useState<LiveChatRoom[]>([]);
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LiveChatMessageType[]>([]);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [partners, setPartners] = useState<ChatPartner[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch rooms
  const fetchRooms = useCallback(async () => {
    try {
      setLoadingRooms(true);
      const data = await liveChatApi.getRooms();
      setRooms(data);
    } catch (err) {
      console.error('Failed to fetch rooms:', err);
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  // Fetch unread count
  const fetchUnreadCount = useCallback(async () => {
    try {
      const data = await liveChatApi.getUnreadCount();
      setUnreadCount(data.count);
    } catch {
      // Ignore
    }
  }, []);

  // Fetch partners
  const fetchPartners = useCallback(async () => {
    try {
      const data = await liveChatApi.getPartners();
      setPartners(data);
    } catch {
      // Ignore
    }
  }, []);

  // Fetch messages for a room
  const fetchMessages = useCallback(async (roomId: string, page = 1) => {
    try {
      setLoadingMessages(true);
      const data = await liveChatApi.getMessages(roomId, page);
      if (page === 1) {
        setMessages(data.messages);
      } else {
        // Prepend older messages
        setMessages((prev) => [...data.messages, ...prev]);
      }
      setCurrentPage(data.page);
      setTotalPages(data.totalPages);
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const joinRoom = useCallback(
    (roomId: string) => {
      setCurrentRoomId(roomId);
      setMessages([]); // Clear previous messages
      setCurrentPage(1);

      // Optimistically clear unread count for this room
      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, unreadCount: 0 } : r)),
      );

      void fetchMessages(roomId, 1);
      // Mark as read immediately via REST
      void liveChatApi.markAsRead(roomId).then(() => {
        void fetchUnreadCount();
      });
    },
    [fetchMessages],
  );

  // Handle Socket Room Subscription
  useEffect(() => {
    if (!socket || !isConnected || !currentRoomId) return;

    // Join the room on socket
    socket.emit('join_room', { roomId: currentRoomId });
    socket.emit('mark_read', { roomId: currentRoomId });

    // Cleanup: Leave room when switching or unmounting
    return () => {
      socket.emit('leave_room', { roomId: currentRoomId });
    };
  }, [socket, isConnected, currentRoomId]);

  // Send message using REST API (more reliable for mobile/unstable connections)
  const sendMessage = useCallback(
    async (roomId: string, message: string) => {
      try {
        await liveChatApi.sendMessage(roomId, message);
        
        // Stop typing indicator via socket (if connected)
        if (socket && isConnected) {
          socket.emit('typing', { roomId, isTyping: false });
        }
      } catch (err) {
        console.error('Failed to send message:', err);
      }
    },
    [socket, isConnected],
  );

  // Set typing (debounced)
  const setTyping = useCallback(
    (roomId: string, isTyping: boolean) => {
      if (socket && isConnected) {
        socket.emit('typing', { roomId, isTyping });

        if (isTyping) {
          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
          }
          typingTimeoutRef.current = setTimeout(() => {
            socket.emit('typing', { roomId, isTyping: false });
          }, 3000);
        }
      }
    },
    [socket, isConnected],
  );

  // Mark as read
  const markAsRead = useCallback(
    (roomId: string) => {
      if (socket && isConnected) {
        socket.emit('mark_read', { roomId });
        void liveChatApi.markAsRead(roomId);
      }
    },
    [socket, isConnected],
  );

  // Load more (older) messages
  const loadMoreMessages = useCallback(() => {
    if (currentRoomId && currentPage < totalPages) {
      void fetchMessages(currentRoomId, currentPage + 1);
    }
  }, [currentRoomId, currentPage, totalPages, fetchMessages]);

  // Create or find a room
  const createRoom = useCallback(
    async (targetUserId: string, type: string, courseId?: string) => {
      const room = await liveChatApi.createRoom(targetUserId, type, courseId);
      await fetchRooms();
      return room;
    },
    [fetchRooms],
  );

  // Socket event listeners
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleReceiveMessage = (message: LiveChatMessageType) => {
      // Update messages if we're in the same room
      if (message.roomId === currentRoomId) {
        setMessages((prev) => {
          // Avoid duplicates
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });
      }

      // Update rooms list (last message + unread)
      setRooms((prev) =>
        prev.map((room) => {
          if (room.id === message.roomId) {
            return {
              ...room,
              lastMessage: message,
              lastMessageAt: message.createdAt,
              unreadCount:
                message.roomId === currentRoomId
                  ? room.unreadCount
                  : room.unreadCount + 1,
            };
          }
          return room;
        }),
      );
    };

    const handleTyping = (data: {
      roomId: string;
      userId: string;
      isTyping: boolean;
    }) => {
      setTypingUsers((prev) => {
        if (data.isTyping) {
          if (prev.some((t) => t.userId === data.userId && t.roomId === data.roomId))
            return prev;
          return [...prev, { userId: data.userId, roomId: data.roomId }];
        } else {
          return prev.filter(
            (t) => !(t.userId === data.userId && t.roomId === data.roomId),
          );
        }
      });
    };

    const handleReadReceipt = (data: { roomId: string; readBy: string }) => {
      if (data.roomId === currentRoomId) {
        setMessages((prev) =>
          prev.map((m) => ({
            ...m,
            isRead: true,
          })),
        );
      }
    };

    const handleUnreadCount = (data: { count: number }) => {
      setUnreadCount(data.count);
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('typing', handleTyping);
    socket.on('read_receipt', handleReadReceipt);
    socket.on('unread_count', handleUnreadCount);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('typing', handleTyping);
      socket.off('read_receipt', handleReadReceipt);
      socket.off('unread_count', handleUnreadCount);
    };
  }, [socket, isConnected, currentRoomId]);

  // Initial data fetch
  useEffect(() => {
    void fetchRooms();
    void fetchUnreadCount();
    void fetchPartners();
  }, [fetchRooms, fetchUnreadCount, fetchPartners]);

  return {
    rooms,
    messages,
    typingUsers,
    unreadCount,
    partners,
    onlineUsers,
    isConnected,
    loadingRooms,
    loadingMessages,
    currentRoomId,
    currentPage,
    totalPages,
    fetchRooms,
    fetchUnreadCount,
    joinRoom,
    sendMessage,
    setTyping,
    markAsRead,
    loadMoreMessages,
    createRoom,
  };
}
