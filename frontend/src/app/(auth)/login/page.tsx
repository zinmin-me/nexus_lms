'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { GoogleAuthButton } from '@/components/auth/google-auth-button';
import { Suspense } from 'react';
import { adminSettingsApi } from '@/lib/api/admin-settings';

export const dynamic = 'force-dynamic';

// Separate component to handle search params
function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login, user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const redirectTo = searchParams.get('redirect');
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

  // Redirect if already authenticated
  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      if (redirectTo && redirectTo.startsWith('/') && user.role === 'student') {
        router.push(redirectTo);
      } else if (user.role === 'admin' || user.role === 'super_admin') {
        router.push('/admin');
      } else if (user.role === 'instructor') {
        router.push('/instructor');
      } else {
        router.push('/student');
      }
    }
  }, [isLoading, isAuthenticated, user, router, redirectTo]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      // The login function updates user state synchronously
      // The useEffect will handle the redirect when user state updates
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.invalidCredentials'));
      setLoading(false);
    }
  }

  // Show loading while checking auth status
  if (isLoading) {
    return (
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="text-center">{t('auth.loading')}</div>
      </div>
    );
  }

  // Don't render form if already authenticated (redirect is in progress)
  if (isAuthenticated) {
    return null;
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="mb-2 text-center text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
        {t('auth.signIn')}
      </h1>
      <p className="mb-6 text-center text-sm text-slate-600 dark:text-slate-400">
        {t('auth.signInSubtitle')}
      </p>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            {t('auth.email')}
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            {t('auth.password')}
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? t('auth.signingIn') : t('auth.signIn')}
        </button>
      </form>

      <div className="mt-6 flex items-center">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        <span className="px-3 text-xs uppercase tracking-wide text-slate-400">
          OR
        </span>
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
      </div>

      {platformSettings['platform.googleOAuthEnabled'] !== false && (
        <GoogleAuthButton label="Continue with Google" />
      )}

      <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
        {t('auth.noAccount')}{' '}
        <Link
          href="/register"
          className="font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400"
        >
          {t('auth.signUpLink')}
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
