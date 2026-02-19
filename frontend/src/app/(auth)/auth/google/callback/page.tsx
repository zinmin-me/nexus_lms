'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setTokens } from '@/lib/utils/token';

import { Suspense } from 'react';

export const dynamic = 'force-dynamic';

function GoogleCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  const errorFromUrl =
    searchParams.get('message') ||
    (searchParams.get('error') === 'deactivated' ? 'Your account has been deactivated.' : null) ||
    (searchParams.get('error') ? 'Google sign in failed. Please try again.' : null);
  const displayError = errorFromUrl || error;

  useEffect(() => {
    if (errorFromUrl) return;

    const accessToken = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');

    if (accessToken && refreshToken) {
      setTokens(accessToken, refreshToken);
      router.replace('/student');
    } else {
      setError('Google sign in failed. Please try again.');
    }
  }, [router, searchParams, errorFromUrl]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {!displayError ? (
          <div className="text-center text-slate-700 dark:text-slate-200">
            <p className="mb-2 text-lg font-semibold">Signing you in with Google…</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Please wait while we complete your login.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-base font-medium text-slate-800 dark:text-slate-100">
              Sign in could not be completed
            </p>
            <p className="text-sm text-red-600 dark:text-red-400">{displayError}</p>
            <button
              type="button"
              onClick={() => router.replace('/login')}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <GoogleCallbackContent />
    </Suspense>
  );
}

