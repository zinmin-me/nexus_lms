'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { useSocket } from '@/contexts/socket-context';
import { usePlatformSettings, getLogoUrl } from '@/hooks/use-platform-settings';

interface NavItem {
  nameKey: string;
  href: string;
  icon: string;
}

const navigation: NavItem[] = [
  { nameKey: 'sidebar.dashboard', href: '/admin', icon: '📊' },
  { nameKey: 'sidebar.users', href: '/admin/users', icon: '👥' },
  { nameKey: 'sidebar.students', href: '/admin/students', icon: '🎓' },
  { nameKey: 'sidebar.instructors', href: '/admin/instructors', icon: '👨‍🏫' },
  { nameKey: 'sidebar.categories', href: '/admin/categories', icon: '📂' },
  { nameKey: 'sidebar.courses', href: '/admin/courses', icon: '📚' },
  { nameKey: 'sidebar.enrollments', href: '/admin/enrollments', icon: '✅' },
  { nameKey: 'sidebar.payments', href: '/admin/payments', icon: '💳' },
  { nameKey: 'sidebar.banks', href: '/admin/banks', icon: '🏦' },
  { nameKey: 'sidebar.earnings', href: '/admin/earnings', icon: '💰' },
  { nameKey: 'sidebar.ratings', href: '/admin/ratings', icon: '⭐' },
  { nameKey: 'sidebar.analytics', href: '/admin/analytics', icon: '📈' },
  { nameKey: 'sidebar.chat', href: '/admin/chat', icon: '💬' },
  { nameKey: 'sidebar.settings', href: '/admin/settings', icon: '⚙️' },
];

interface AdminSidebarProps {
  /** Whether the mobile drawer is open */
  open?: boolean;
  /** Callback to close the mobile drawer */
  onClose?: () => void;
}

export function AdminSidebar({ open, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const { name: platformName, logoUrl } = usePlatformSettings();
  const { unreadCount } = useSocket();

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const handleNavClick = () => {
    // Close the mobile drawer when a link is tapped
    onClose?.();
  };

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Logo/Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <Link href="/admin" className="flex items-center gap-2" onClick={handleNavClick}>
          {logoUrl ? (
            <img
              src={getLogoUrl(logoUrl) || ''}
              alt={platformName}
              className="h-8 w-auto object-contain"
            />
          ) : (
            <span className="text-2xl">🎓</span>
          )}
          <span className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {platformName}
          </span>
        </Link>
        {/* Close button – only visible inside the mobile drawer */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 md:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close sidebar"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto space-y-1 px-3 py-4">
        {navigation.map((item) => {
          // Settings and Banks are visible only for super admins
          if (
            (item.nameKey === 'sidebar.settings' || item.nameKey === 'sidebar.banks') &&
            user?.role !== 'super_admin'
          ) {
            return null;
          }

          // Only mark item active when its route is actually current
          const isRootAdmin = item.href === '/admin';
          const isActive = isRootAdmin
            ? pathname === item.href
            : pathname === item.href || pathname?.startsWith(item.href + '/');

          return (
            <Link
              key={item.nameKey}
              href={item.href}
              onClick={handleNavClick}
              className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span className="flex-1">{t(item.nameKey)}</span>
              {item.nameKey === 'sidebar.chat' && unreadCount > 0 && (
                <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm animate-pulse-short">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        {/* User Info */}
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-sm font-bold text-white">
            {user?.fullName?.[0]?.toUpperCase() || user?.email[0]?.toUpperCase()}
          </div>
          <div className="flex-1 overflow-hidden">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-50">
              {user?.fullName || user?.email}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {user?.role === 'admin' ? t('sidebar.roleAdmin') :
               user?.role === 'super_admin' ? t('sidebar.roleSuperAdmin') :
               user?.role?.toUpperCase()}
            </p>
          </div>
        </div>
        <div className="mb-3 border-t border-slate-200 dark:border-slate-700" />
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:bg-red-500 dark:hover:bg-red-600"
        >
          <span>⎋</span>
          <span>{t('sidebar.logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar – always visible on md+ */}
      <div className="hidden md:flex md:w-64 md:shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile drawer overlay */}
      {open && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Dark overlay */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden
          />
          {/* Slide-in sidebar */}
          <div className="relative z-50 animate-slide-in-left">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
