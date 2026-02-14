'use client';

import { useTheme } from '@/contexts/theme-context';
import { useState, useEffect } from 'react';

export function ThemeToggle() {
  const { theme, themeMode, setThemeMode, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Return a placeholder to prevent hydration mismatch
    return (
      <button
        type="button"
        className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Theme toggle"
      >
        <span className="text-lg">🌓</span>
      </button>
    );
  }

  return (
    <div className="relative">
      {/* Simple Toggle Button */}
      <button
        type="button"
        onClick={toggleTheme}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-all hover:bg-slate-100 hover:scale-105 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        title={`Current: ${theme} mode (${themeMode === 'system' ? 'system' : 'manual'})`}
      >
        {theme === 'light' ? (
          <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
            />
          </svg>
        ) : (
          <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
            />
          </svg>
        )}
      </button>

      {/* Advanced Theme Menu (Optional - can be shown on hover or click) */}
      {/* Uncomment if you want a dropdown menu with system/light/dark options */}
      {/*
      <div className="absolute right-0 top-full mt-2 w-48 rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="p-1">
          <button
            onClick={() => setThemeMode('light')}
            className={`w-full rounded px-3 py-2 text-left text-sm ${
              themeMode === 'light'
                ? 'bg-blue-100 text-blue-900 dark:bg-blue-900/30 dark:text-blue-300'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            ☀️ Light
          </button>
          <button
            onClick={() => setThemeMode('dark')}
            className={`w-full rounded px-3 py-2 text-left text-sm ${
              themeMode === 'dark'
                ? 'bg-blue-100 text-blue-900 dark:bg-blue-900/30 dark:text-blue-300'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            🌙 Dark
          </button>
          <button
            onClick={() => setThemeMode('system')}
            className={`w-full rounded px-3 py-2 text-left text-sm ${
              themeMode === 'system'
                ? 'bg-blue-100 text-blue-900 dark:bg-blue-900/30 dark:text-blue-300'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            💻 System
          </button>
        </div>
      </div>
      */}
    </div>
  );
}
