'use client';

import { useState } from 'react';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { StudentSidebar } from '@/components/student/student-sidebar';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { UserRole } from '@/lib/types/auth';
import { usePathname } from 'next/navigation';

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Check if we're on a lesson page - these should be full screen
  const isLessonPage = pathname?.includes('/lessons/') && pathname?.match(/\/lessons\/[^/]+$/);

  return (
    <ProtectedRoute roles={[UserRole.STUDENT]}>
      {isLessonPage ? (
        // Full screen layout for lesson pages
        <div className="h-screen h-[100dvh] overflow-hidden bg-slate-50 dark:bg-slate-950">
          {children}
        </div>
      ) : (
        // Normal layout with sidebar and collapsible drawer
        <div className="flex h-screen h-[100dvh] overflow-hidden bg-slate-50 dark:bg-slate-950">
          {/* Sidebar: desktop always visible, mobile collapsible drawer */}
          <StudentSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

          {/* Main content area */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Top header bar */}
            <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80">
              {/* Hamburger menu – mobile only */}
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50"
                aria-label="Open sidebar"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="4" x2="20" y1="12" y2="12" />
                  <line x1="4" x2="20" y1="6" y2="6" />
                  <line x1="4" x2="20" y1="18" y2="18" />
                </svg>
              </button>

              {/* Spacer on desktop (no hamburger) */}
              <div className="hidden md:block" />

            {/* Right side controls */}
            <div className="flex items-center gap-2">
              <NotificationBell basePath="/student" />
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </header>

            {/* Scrollable page content */}
            <main className="flex-1 overflow-y-auto">
              {pathname?.includes('/chat') ? (
                <div className="h-full">{children}</div>
              ) : (
                <div className="mx-auto max-w-7xl px-4 py-6 pb-10 sm:px-6 sm:pb-6 lg:px-8">
                  {children}
                </div>
              )}
            </main>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}
