'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { aiApi, type AskQuestionResponse } from '@/lib/api/ai';

export interface ChatMessageItem {
  role: 'student' | 'ai';
  message: string;
  createdAt?: string;
}

interface AskAIPanelProps {
  courseId: string;
  lessonId: string;
  messages: ChatMessageItem[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessageItem[]>>;
  sessionId: string | null;
  setSessionId: React.Dispatch<React.SetStateAction<string | null>>;
  onClose: () => void;
  onMinimize: () => void;
}

/**
 * Student Q&A AI panel: chat UI for asking questions about the current lesson.
 * State (messages, sessionId) is owned by parent so it persists when minimized.
 */
export function AskAIPanel({
  courseId,
  lessonId,
  messages,
  setMessages,
  sessionId,
  setSessionId,
  onClose,
  onMinimize,
}: AskAIPanelProps) {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setInput('');
    setError(null);

    const userMessage: ChatMessageItem = {
      role: 'student',
      message: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const res: AskQuestionResponse = await aiApi.ask({
        courseId,
        lessonId,
        message: text,
        ...(sessionId ? { sessionId } : {}),
      });

      setSessionId(res.sessionId);
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          message: res.reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to get answer';
      setError(msg);
      setMessages((prev) => [
        ...prev,
        { role: 'ai', message: `${t('panel.askAiError') || 'Error'}: ${msg}` },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col rounded-t-xl border border-b-0 border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-t-xl max-sm:rounded-none max-sm:border-0">
      {/* Header with Minimize and Close */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 sm:text-lg">
          {t('panel.askAi') || 'Ask Assistant'}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onMinimize}
            className="rounded p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            aria-label={t('panel.minimize') || 'Minimize'}
            title={t('panel.minimize') || 'Minimize'}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            aria-label={t('common.close') || 'Close'}
            title={t('common.close') || 'Close'}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[120px] sm:p-4 sm:space-y-4 sm:min-h-[200px] mb-5">
        {messages.length === 0 && (
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            {t('panel.askAiPlaceholder') ||
              'Ask a question about this lesson. Answers are based only on course content.'}
          </p>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === 'student' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-4 py-2 text-sm ${msg.role === 'student'
                ? 'bg-blue-600 text-white dark:bg-blue-500'
                : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                }`}
            >
              <p className="whitespace-pre-wrap break-words">{msg.message}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-lg bg-slate-100 px-4 py-2 dark:bg-slate-800">
              <span className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                {t('panel.askAiThinking') || 'Thinking...'}
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && (
        <p className="px-4 py-1 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}

      {/* Input area: improved contrast and alignment */}
      <div className="border-t border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50 sm:p-4">
        <div className="flex items-end gap-3">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('panel.askAiInputPlaceholder') || 'Ask about this lesson...'}
            rows={1}
            className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-500 transition-shadow focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:ring-offset-0 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/30"
            disabled={loading}
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={loading || !input.trim()}
            className="flex h-[44px] shrink-0 items-center justify-center rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 sm:px-5"
          >
            {t('common.send') || 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AskAIButtonProps {
  courseId: string;
  lessonId: string;
}

/**
 * Draggable floating Ask Assistant button.
 * Click to open the chat panel. Drag to reposition anywhere on the screen.
 */
export function AskAIButton({ courseId, lessonId }: AskAIButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Position state: bottom-right by default
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [initialized, setInitialized] = useState(false);
  const dragging = useRef(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const dragStartMouse = useRef({ x: 0, y: 0 });
  const hasMoved = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Initialize position to bottom-right corner on mount
  useEffect(() => {
    const x = window.innerWidth - 200;
    const y = window.innerHeight - 80;
    setPosition({ x: Math.max(8, x), y: Math.max(8, y) });
    setInitialized(true);
  }, []);

  // Clamp position within viewport
  const clamp = useCallback((pos: { x: number; y: number }) => {
    const btnW = buttonRef.current?.offsetWidth ?? 160;
    const btnH = buttonRef.current?.offsetHeight ?? 48;
    return {
      x: Math.min(Math.max(0, pos.x), window.innerWidth - btnW),
      y: Math.min(Math.max(0, pos.y), window.innerHeight - btnH),
    };
  }, []);

  // Pointer down: start tracking
  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Ignore if the panel is open (button hidden)
      if (open) return;
      dragging.current = true;
      hasMoved.current = false;
      dragStartMouse.current = { x: e.clientX, y: e.clientY };
      dragStartPos.current = { ...position };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [open, position],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return;
      const dx = e.clientX - dragStartMouse.current.x;
      const dy = e.clientY - dragStartMouse.current.y;
      // Only start "real" drag after 4px movement (to distinguish from click)
      if (!hasMoved.current && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      hasMoved.current = true;
      setPosition(
        clamp({
          x: dragStartPos.current.x + dx,
          y: dragStartPos.current.y + dy,
        }),
      );
    },
    [clamp],
  );

  const onPointerUp = useCallback(() => {
    dragging.current = false;
  }, []);

  const handleClick = () => {
    // Only open if user didn't drag
    if (hasMoved.current) return;
    setMinimized(false);
    setOpen(true);
  };

  const handleMinimize = () => {
    setOpen(false);
    setMinimized(true);
  };

  const handleClose = () => {
    setOpen(false);
    setMinimized(false);
    setMessages([]);
    setSessionId(null);
  };

  // Compute where the panel should appear relative to button
  const panelStyle = (): React.CSSProperties => {
    // Full-screen on mobile
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    if (isMobile) {
      return { position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 50 };
    }
    const panelW = 448; // max-w-md ≈ 28rem = 448px
    const panelH = 480;
    // Try to place above and left of button
    let left = position.x - panelW + (buttonRef.current?.offsetWidth ?? 160);
    let top = position.y - panelH - 12;
    // If panel goes off top, place below
    if (top < 8) top = position.y + (buttonRef.current?.offsetHeight ?? 48) + 12;
    // If panel goes off left, adjust
    if (left < 8) left = 8;
    // If panel goes off right
    if (left + panelW > window.innerWidth - 8) left = window.innerWidth - panelW - 8;
    return { position: 'fixed', left, top, width: panelW, height: panelH, zIndex: 50 };
  };

  if (!initialized) return null;

  return (
    <>
      {/* Draggable floating button */}
      {!open && (
        <button
          ref={buttonRef}
          type="button"
          onClick={handleClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className="fixed z-40 flex items-center gap-2 rounded-full bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-lg select-none hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 sm:px-5 sm:py-3 sm:text-sm"
          style={{
            left: position.x,
            top: position.y,
            cursor: dragging.current ? 'grabbing' : 'grab',
            touchAction: 'none',
          }}
          aria-label={t('panel.askAi') || 'Ask Assistant'}
          title={t('panel.askAi') || 'Ask Assistant'}
        >
          <span aria-hidden>💬</span>
          {minimized && messages.length > 0 ? (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/25 px-1.5 text-xs">
              {messages.length}
            </span>
          ) : (
            <span>{t('panel.askAi') || 'Ask Assistant'}</span>
          )}
        </button>
      )}

      {/* Chat panel – positioned near the button */}
      {open && (
        <div style={panelStyle()}>
          <AskAIPanel
            courseId={courseId}
            lessonId={lessonId}
            messages={messages}
            setMessages={setMessages}
            sessionId={sessionId}
            setSessionId={setSessionId}
            onClose={handleClose}
            onMinimize={handleMinimize}
          />
        </div>
      )}
    </>
  );
}
