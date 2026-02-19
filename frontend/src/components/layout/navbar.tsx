'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';

import { ThemeToggle } from '@/components/theme/theme-toggle';
import { LanguageSwitcher } from '@/components/ui/language-switcher';

import { useEffect, useState } from 'react';
import { adminSettingsApi } from '@/lib/api/admin-settings';

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const { t } = useTranslation();
  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({});

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const settings = await adminSettingsApi.getCategoryPublic('platform');
        setPlatformSettings(settings);
      } catch (error) {
        console.error('Failed to fetch platform settings:', error);
      }
    };
    fetchSettings();
  }, []);

  // Use platform settings if available, otherwise fallback to translation
  const rawAppName = platformSettings['platform.name'] || t('nav.appName');
  const appName = typeof rawAppName === 'string' ? rawAppName : 'Ulearn Academy';
  const logoUrl = platformSettings['platform.logoUrl'];

  // Determine words for mobile display logic
  const words = appName.trim().split(/\s+/);
  const isMultiWord = words.length >= 2;
  const firstWord = words[0];

  return (
    <nav className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center">
            <Link href="/" className="flex items-center gap-2 text-xl font-semibold text-slate-900 dark:text-slate-50">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt={appName}
                  className={`${isMultiWord ? 'block' : 'hidden sm:block'} h-8 w-auto object-contain`}
                />
              )}
              {isMultiWord ? (
                <>
                  <span className="block sm:hidden flex items-center">
                    <span className="text-[#184A82] dark:text-[#85AA44]">{firstWord.charAt(0)}</span>
                    <span className="text-[#85AA44] dark:text-[#184A82]">{firstWord.slice(1)}</span>
                  </span>
                  <span className="hidden sm:block">
                     {words.map((word, index) => (
                        <span key={index} className="mr-1 last:mr-0 inline-block">
                           <span className="text-[#184A82] dark:text-[#85AA44]">{word.charAt(0)}</span>
                           <span className="text-[#85AA44] dark:text-[#1888c7]">{word.slice(1)}</span>
                        </span>
                     ))}
                  </span>
                </>
              ) : (
                <span>
                   <span className="text-[#184A82] dark:text-[#85AA44]">{appName.charAt(0)}</span>
                   <span className="text-[#85AA44] dark:text-[#184A82]">{appName.slice(1)}</span>
                </span>
              )}
            </Link>
            {isAuthenticated && (
              <div className="ml-10 flex items-baseline space-x-4">
                {user?.role === 'student' && (
                  <Link
                    href="/student"
                    className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {t('nav.studentPanel')}
                  </Link>
                )}
                {user?.role === 'instructor' && (
                  <Link
                    href="/instructor"
                    className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {t('nav.instructorPanel')}
                  </Link>
                )}
                {(user?.role === 'admin' || user?.role === 'super_admin') && (
                  <Link
                    href="/admin"
                    className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {t('nav.adminPanel')}
                  </Link>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <ThemeToggle />
            {isAuthenticated ? (
              <div className="flex items-center space-x-4">
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  {user?.fullName || user?.email}
                </span>
                <button
                  onClick={logout}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-50 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  {t('nav.logout')}
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-4">
                <Link
                  href="/login"
                  className="rounded-md px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  href="/register"
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-50 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  {t('nav.signUp')}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
