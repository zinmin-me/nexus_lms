'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/auth-context';
import { GoogleAuthButton } from '@/components/auth/google-auth-button';
import { adminSettingsApi } from '@/lib/api/admin-settings';
import { useEffect } from 'react';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register } = useAuth();
  const router = useRouter();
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await register(email, password, fullName);
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.registrationFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-800 bg-white p-6 shadow-xl sm:p-8 dark:border-slate-700 dark:bg-slate-900">
      <h1 className="mb-2 text-center text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
        {t('auth.createAccount')}
      </h1>
      <p className="mb-6 text-center text-sm text-slate-600 dark:text-slate-400">
        {t('auth.createAccountSubtitle')}
      </p>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="fullName"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            {t('auth.fullName')}
          </label>
          <input
            id="fullName"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
          />
        </div>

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
          {loading ? t('auth.creatingAccount') : t('auth.signUp')}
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
        {t('auth.hasAccount')}{' '}
        <Link
          href="/login"
          className="font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400"
        >
          {t('auth.signInLink')}
        </Link>
      </p>
    </div>
  );
}
