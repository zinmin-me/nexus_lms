'use client';

import { useEffect } from 'react';
import '@/i18n/config';
import i18n from '@/i18n/config';

/**
 * Client-only provider that ensures i18n config is loaded.
 * Sets document.documentElement.lang to current locale.
 */
export function I18nProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const updateLang = () => {
      const lng = i18n.language || 'en';
      if (typeof document !== 'undefined') document.documentElement.lang = lng;
    };
    updateLang();
    i18n.on('languageChanged', updateLang);
    return () => i18n.off('languageChanged', updateLang);
  }, []);
  return <>{children}</>;
}
