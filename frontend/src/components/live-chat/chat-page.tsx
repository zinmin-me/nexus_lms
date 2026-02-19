'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLiveChat } from '@/hooks/use-live-chat';
import { useAuth } from '@/contexts/auth-context';
import type { LiveChatRoom, LiveChatMessageType, ChatPartner } from '@/lib/api/live-chat';
import { useTranslation } from 'react-i18next';

/* ═══════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════ */
function getPartnerInfo(room: LiveChatRoom, userId: string) {
  const isP1 = room.participantOneId === userId;
  return isP1 ? room.participantTwo : room.participantOne;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatMessageTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getRoleLabel(role: string) {
  switch (role) {
    case 'admin': case 'super_admin': return 'Admin';
    case 'instructor': return 'Instructor';
    case 'student': return 'Student';
    default: return role;
  }
}

function getRoleBadgeColor(role: string) {
  switch (role) {
    case 'admin': case 'super_admin': return 'bg-red-500';
    case 'instructor': return 'bg-violet-500';
    case 'student': return 'bg-blue-500';
    default: return 'bg-slate-500';
  }
}

function getRoomTypeFromRoles(myRole: string, partnerRole: string): string {
  const roles = [myRole, partnerRole].sort();
  if (roles.includes('admin') || roles.includes('super_admin')) {
    if (roles.includes('instructor')) return 'admin_instructor';
    if (roles.includes('student')) return 'admin_student';
  }
  return 'student_instructor';
}

function getInitials(name?: string, email?: string) {
  if (name) {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }
  return (email || '?')[0].toUpperCase();
}

/* ═══════════════════════════════════════════════════════
   CSS Styles (Layout & Animation ONLY)
   Colors moved to Tailwind classes
   ═══════════════════════════════════════════════════════ */
const CHAT_LAYOUT_STYLES = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @keyframes bounce {
    0%, 80%, 100% { transform: translateY(0); }
    40% { transform: translateY(-6px); }
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* ─── Back Button (hidden on desktop) ─── */
  .chat-back-btn {
    display: none !important;
  }

  /* ─── Message bubble max-width ─── */
  .chat-msg-bubble {
    max-width: 70%;
  }

  /* ─── Room name max-width ─── */
  .chat-room-name {
    max-width: 150px;
  }
  .chat-room-preview {
    max-width: 200px;
  }

  /* ================================================
     RESPONSIVE (Mobile < 768px)
     ================================================ */
  @media (max-width: 768px) {
    .chat-sidebar {
      width: 100% !important;
      min-width: 100% !important;
      border-right: none !important;
    }
    
    .chat-main {
      width: 100% !important;
      min-width: 100% !important;
    }

    /* Toggle visibility based on state class on container */
    .chat-container.mobile-view-list .chat-main {
      display: none !important;
    }
    .chat-container.mobile-view-list .chat-sidebar {
      display: flex !important;
    }

    .chat-container.mobile-view-chat .chat-sidebar {
      display: none !important;
    }
    .chat-container.mobile-view-chat .chat-main {
      display: flex !important;
    }

    /* Show back button on mobile */
    .chat-back-btn {
      display: flex !important;
    }

    /* Message bubbles wider on mobile */
    .chat-msg-bubble {
      max-width: 85%;
    }

    .chat-room-name {
      max-width: none;
    }
    .chat-room-preview {
      max-width: 70vw;
    }
  }

  /* ─── Hide Scrollbar ─── */
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
`;

/* ═══════════════════════════════════════════════════════
   ChatPage
   ═══════════════════════════════════════════════════════ */
export default function ChatPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const chat = useLiveChat();
  const [selectedRoom, setSelectedRoom] = useState<LiveChatRoom | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [showNewChat, setShowNewChat] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chat.messages]);

  // Handle room selection
  const handleSelectRoom = useCallback((room: LiveChatRoom) => {
    setSelectedRoom(room);
    setMobileView('chat');
    chat.joinRoom(room.id);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [chat]);

  // Handle go back to room list (mobile)
  const handleBackToRooms = useCallback(() => {
    setMobileView('list');
    setSelectedRoom(null);
  }, []);

  // Handle new chat with a partner
  const handleStartChat = useCallback(async (partner: ChatPartner) => {
    if (!user) return;
    const type = getRoomTypeFromRoles(user.role, partner.role);
    const room = await chat.createRoom(partner.id, type);
    setSelectedRoom(room as unknown as LiveChatRoom);
    setShowNewChat(false);
    setMobileView('chat');
    chat.joinRoom(room.id);
  }, [user, chat]);

  // Send message
  const handleSend = useCallback(() => {
    if (!messageInput.trim() || !selectedRoom) return;
    chat.sendMessage(selectedRoom.id, messageInput.trim());
    setMessageInput('');
    chat.setTyping(selectedRoom.id, false);
  }, [messageInput, selectedRoom, chat]);

  // Handle typing
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setMessageInput(e.target.value);
    if (selectedRoom) {
      chat.setTyping(selectedRoom.id, e.target.value.length > 0);
    }
  }, [selectedRoom, chat]);

  // Handle Enter key
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  // Scroll to load more
  const handleScroll = useCallback(() => {
    const container = messageContainerRef.current;
    if (container && container.scrollTop === 0 && chat.currentPage < chat.totalPages) {
      chat.loadMoreMessages();
    }
  }, [chat]);

  const typingInRoom = chat.typingUsers.filter(t => t.roomId === selectedRoom?.id);
  const isPartnerOnline = selectedRoom
    ? chat.onlineUsers.has(getPartnerInfo(selectedRoom, user?.id || '').id)
    : false;

  const filteredRooms = chat.rooms.filter(room => {
    if (!searchQuery) return true;
    const partner = getPartnerInfo(room, user?.id || '');
    const term = searchQuery.toLowerCase();
    return (partner.fullName || partner.email).toLowerCase().includes(term) || 
           partner.role.toLowerCase().includes(term);
  });

  const filteredPartners = chat.partners.filter(p => {
    if (!searchQuery) return true;
    const term = searchQuery.toLowerCase();
    return (p.fullName || p.email).toLowerCase().includes(term) || 
           p.role.toLowerCase().includes(term);
  });

  return (
    <>
      <style>{CHAT_LAYOUT_STYLES}</style>
      <div className={`chat-container mobile-view-${mobileView} h-full w-full flex overflow-hidden relative bg-white dark:bg-slate-950`}>
        {/* ─── Room List Sidebar ─── */}
        <div className="chat-sidebar w-[340px] min-w-[340px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 m-0">
              💬 Messages
            </h2>
            <button
              onClick={() => { setShowNewChat(!showNewChat); }}
              className="bg-gradient-to-br from-indigo-500 to-violet-500 text-white border-none rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
            >
              + New
            </button>
          </div>

          {/* Search Bar */}
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <input
                type="text"
                placeholder="Search name or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors dark:text-slate-200 placeholder:text-slate-400"
              />
              <span className="absolute left-3 top-2.5 text-slate-400 text-sm">🔍</span>
            </div>
          </div>

          {/* New Chat Panel */}
          {showNewChat && (
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-500/10 max-h-[300px] overflow-y-auto animate-[fadeIn_0.2s_ease] no-scrollbar">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Start a conversation with:
              </p>
              {filteredPartners.map((partner) => (
                <button
                  key={partner.id}
                  onClick={() => void handleStartChat(partner)}
                  className="flex items-center gap-2.5 w-full p-2.5 bg-transparent border border-slate-200 dark:border-white/10 rounded-lg cursor-pointer mb-1.5 transition-colors hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {getInitials(partner.fullName, partner.email)}
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {partner.fullName || partner.email}
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded text-white font-semibold ${getRoleBadgeColor(partner.role)}`}>
                      {getRoleLabel(partner.role)}
                    </span>
                  </div>
                  {chat.onlineUsers.has(partner.id) && (
                    <div className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                  )}
                </button>
              ))}
              {filteredPartners.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-5">
                  No available partners
                </p>
              )}
            </div>
          )}

          {/* Room List */}
          <div className="flex-1 overflow-y-auto no-scrollbar">
            {chat.loadingRooms ? (
              <div className="flex justify-center p-10">
                <div className="w-8 h-8 border-[3px] border-indigo-500/20 border-t-indigo-500 rounded-full animate-[spin_0.8s_linear_infinite]" />
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="text-center p-10 pt-10">
                <div className="text-5xl mb-3">💬</div>
                <p className="text-sm text-slate-500 dark:text-slate-400">No conversations yet</p>
                <p className="text-xs text-slate-400 dark:text-slate-500">Start a new chat!</p>
              </div>
            ) : (
              filteredRooms.map((room) => {
                const partner = getPartnerInfo(room, user?.id || '');
                const isSelected = selectedRoom?.id === room.id;
                const isOnline = chat.onlineUsers.has(partner.id);

                return (
                  <button
                    key={room.id}
                    onClick={() => handleSelectRoom(room)}
                    className={`flex items-center gap-3 w-full p-3.5 border-none cursor-pointer transition-all text-left border-l-[3px]
                      ${isSelected 
                        ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-500' 
                        : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white text-sm font-bold ${getRoleBadgeColor(partner.role)}`}>
                        {getInitials(partner.fullName, partner.email)}
                      </div>
                      {isOnline && (
                        <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 border-2 border-slate-50 dark:border-slate-900" />
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className={`chat-room-name block truncate text-sm ${room.unreadCount > 0 ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-200'}`}>
                          {partner.fullName || partner.email}
                        </span>
                        {room.lastMessageAt && (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 ml-2">
                            {formatTime(room.lastMessageAt)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`chat-room-preview block truncate text-xs ${room.unreadCount > 0 ? 'text-slate-600 dark:text-slate-300 font-medium' : 'text-slate-500 dark:text-slate-500'}`}>
                          {room.lastMessage?.message || 'No messages yet'}
                        </span>
                        {room.unreadCount > 0 && (
                          <div className="bg-indigo-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center shrink-0 ml-2">
                            {room.unreadCount}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ─── Message Area ─── */}
        <div className="chat-main flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 min-w-0">
          {!selectedRoom ? (
            /* Empty State */
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-5">
              <div className="w-20 h-20 rounded-full bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-4xl">
                💬
              </div>
              <div className="text-center">
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 m-0 mb-1">
                  Welcome to Chat
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 m-0">
                  Select a conversation or start a new one
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
                {/* Back button — shown on mobile via CSS */}
                <button
                  onClick={handleBackToRooms}
                  className="chat-back-btn border-none bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-200 cursor-pointer px-2.5 py-1.5 text-base rounded-lg items-center justify-center shrink-0 hover:bg-slate-200 dark:hover:bg-white/20 transition-colors"
                >
                  ←
                </button>

                <div className="relative shrink-0">
                  <div className={`w-[38px] h-[38px] rounded-full flex items-center justify-center text-white text-xs font-bold ${getRoleBadgeColor(getPartnerInfo(selectedRoom, user?.id || '').role)}`}>
                    {getInitials(
                      getPartnerInfo(selectedRoom, user?.id || '').fullName,
                      getPartnerInfo(selectedRoom, user?.id || '').email,
                    )}
                  </div>
                  {isPartnerOnline && (
                    <div className="absolute -bottom-px -right-px w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white dark:border-slate-900" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {getPartnerInfo(selectedRoom, user?.id || '').fullName ||
                     getPartnerInfo(selectedRoom, user?.id || '').email}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] px-1.5 py-[1px] rounded text-white font-bold ${getRoleBadgeColor(getPartnerInfo(selectedRoom, user?.id || '').role)}`}>
                      {getRoleLabel(getPartnerInfo(selectedRoom, user?.id || '').role)}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isPartnerOnline ? '● Online' : '○ Offline'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div
                ref={messageContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto p-4 flex flex-col gap-1 no-scrollbar"
              >
                {/* Load more button */}
                {chat.currentPage < chat.totalPages && (
                  <button
                    onClick={chat.loadMoreMessages}
                    className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/30 rounded-lg px-4 py-1.5 text-xs cursor-pointer self-center mb-3 font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
                  >
                    Load older messages
                  </button>
                )}

                {chat.loadingMessages && chat.messages.length === 0 && (
                  <div className="flex justify-center p-10">
                    <div className="w-8 h-8 border-[3px] border-indigo-500/20 border-t-indigo-500 rounded-full animate-[spin_0.8s_linear_infinite]" />
                  </div>
                )}

                {chat.messages.map((msg, idx) => {
                  const isMine = msg.senderId === user?.id;
                  const showTime = idx === 0 ||
                    new Date(msg.createdAt).getTime() - new Date(chat.messages[idx - 1].createdAt).getTime() > 300000;

                  return (
                    <React.Fragment key={msg.id}>
                      {showTime && (
                        <div className="text-center text-slate-400 dark:text-slate-500 text-[11px] py-2">
                          {formatTime(msg.createdAt)}
                        </div>
                      )}
                      <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-0.5`}>
                        <div
                          className={`chat-msg-bubble px-3.5 py-2.5 text-[13px] leading-relaxed break-words
                            ${isMine 
                              ? 'rounded-[16px_16px_4px_16px] bg-gradient-to-br from-indigo-500 to-violet-600 text-white' 
                              : 'rounded-[16px_16px_16px_4px] bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-sm'
                            }`}
                        >
                          <div>{msg.message}</div>
                          <div className={`flex items-center justify-end gap-1 mt-1`}>
                            <span className={`text-[10px] ${isMine ? 'text-white/70' : 'text-slate-400 dark:text-slate-500'}`}>
                              {formatMessageTime(msg.createdAt)}
                            </span>
                            {isMine && (
                              <span className={`text-[10px] ${msg.isRead ? 'text-green-300' : 'text-white/50'}`}>
                                {msg.isRead ? '✓✓' : '✓'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}

                {/* Typing indicator */}
                {typingInRoom.length > 0 && (
                  <div className="flex justify-start mt-1">
                    <div className="px-4 py-2.5 rounded-[16px_16px_16px_4px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex gap-1 items-center shadow-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-[bounce_1.4s_ease-in-out_infinite]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-[bounce_1.4s_ease-in-out_0.2s_infinite]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-[bounce_1.4s_ease-in-out_0.4s_infinite]" />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2.5 items-center bg-white dark:bg-slate-900">
                <input
                  ref={inputRef}
                  type="text"
                  value={messageInput}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm outline-none transition-colors focus:border-indigo-500 dark:focus:border-indigo-500 min-w-0"
                />
                <button
                  onClick={handleSend}
                  disabled={!messageInput.trim()}
                  className={`w-10 h-10 rounded-xl border-none flex items-center justify-center text-base transition-all shrink-0
                    ${messageInput.trim() 
                      ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white cursor-pointer shadow-md hover:opacity-90' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-default'
                    }`}
                >
                  ➤
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
