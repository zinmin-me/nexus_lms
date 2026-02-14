'use client';

import { useState } from 'react';
import { API_BASE_URL } from '@/lib/api/api';

interface GoogleAuthButtonProps {
  label?: string;
}

export function GoogleAuthButton({ label = 'Continue with Google' }: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = () => {
    setLoading(true);
    window.location.href = `${API_BASE_URL}/auth/google`;
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
    >
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white">
        <img
          src="https://developers.google.com/identity/images/g-logo.png"
          alt=""
          className="h-4 w-4"
        />
      </span>
      {loading ? 'Redirecting…' : label}
    </button>
  );
}

