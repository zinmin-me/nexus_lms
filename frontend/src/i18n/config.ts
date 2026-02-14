import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import my from './locales/my.json';
import th from './locales/th.json';

const STORAGE_KEY = 'nexus-lms-locale';
const DEFAULT_LANG = 'en';

function getStoredLang(): string {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && ['en', 'my', 'th'].includes(stored)) return stored;
  } catch {
    /* ignore */
  }
  return DEFAULT_LANG;
}

export function getLocale(): string {
  return getStoredLang();
}

export function setLocale(lng: string): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, lng);
    } catch {
      /* ignore */
    }
  }
}

const resources = {
  en: { translation: en },
  my: { translation: my },
  th: { translation: th },
};

i18n.use(initReactI18next).init({
  resources,
  lng: getStoredLang(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  setLocale(lng);
});

export const supportedLocales = [
  { code: 'en', label: 'English' },
  { code: 'my', label: 'မြန်မာ' },
  { code: 'th', label: 'ไทย' },
] as const;

export type LocaleCode = 'en' | 'my' | 'th';

export default i18n;
