'use client';

import { useTranslation } from 'react-i18next';
import { supportedLocales, getLocale, setLocale } from '@/i18n/config';
import { useState, useEffect, useRef } from 'react';
import { Globe } from 'lucide-react';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [currentLang, setCurrentLang] = useState<string>('en');

  // Sync state with current i18n language
  useEffect(() => {
    setCurrentLang(i18n.language);
  }, [i18n.language]);

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLanguageChange = (code: string) => {
    i18n.changeLanguage(code);
    setCurrentLang(code);
    setIsOpen(false);
    // Optionally reload if needed for server components, but i18next should handle client side
  };

  const currentLocale = supportedLocales.find((l) => l.code === currentLang) || supportedLocales[0];

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Select Language"
      >
        <Globe className="h-4 w-4" />
        <span className="hidden sm:inline">{currentLocale.label}</span>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-40 rounded-md border border-slate-200 bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none dark:border-slate-800 dark:bg-slate-900">
          <div className="py-1">
            {supportedLocales.map((locale) => (
              <button
                key={locale.code}
                onClick={() => handleLanguageChange(locale.code)}
                className={`flex w-full items-center px-4 py-2 text-sm ${
                  currentLang === locale.code
                    ? 'bg-slate-100 text-blue-600 dark:bg-slate-800 dark:text-blue-400'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex-1 text-left">{locale.label}</span>
                {currentLang === locale.code && (
                  <span className="ml-2 text-blue-600 dark:text-blue-400">✓</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
