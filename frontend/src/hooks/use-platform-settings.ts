import { useEffect, useState } from 'react';
import { adminSettingsApi } from '@/lib/api/admin-settings';
import { API_BASE_URL } from '@/lib/api/api';

interface PlatformSettings {
  name: string;
  logoUrl: string | null;
}

const defaultSettings: PlatformSettings = {
  name: 'Nexus LMS',
  logoUrl: null,
};

// Cache for platform settings
let cachedSettings: PlatformSettings | null = null;
let settingsPromise: Promise<PlatformSettings> | null = null;

export function usePlatformSettings(): PlatformSettings {
  const [settings, setSettings] = useState<PlatformSettings>(cachedSettings || defaultSettings);

  useEffect(() => {
    // If we have cached settings, use them immediately
    if (cachedSettings) {
      setSettings(cachedSettings);
      return;
    }

    // If a fetch is already in progress, wait for it
    if (settingsPromise) {
      settingsPromise.then(setSettings).catch(() => {
        // On error, use defaults
        setSettings(defaultSettings);
      });
      return;
    }

    // Fetch settings from public endpoint (no auth required)
    settingsPromise = adminSettingsApi
      .getCategoryPublic('platform')
      .then((data) => {
        const platformSettings: PlatformSettings = {
          name: (data['platform.name'] as string) || defaultSettings.name,
          logoUrl: (data['platform.logoUrl'] as string) || null,
        };
        cachedSettings = platformSettings;
        return platformSettings;
      })
      .catch(() => {
        // On error, use defaults
        return defaultSettings;
      })
      .finally(() => {
        settingsPromise = null;
      });

    settingsPromise.then(setSettings);
  }, []);

  return settings;
}

/**
 * Get the full logo URL (with API base URL if it's a relative path)
 */
export function getLogoUrl(logoUrl: string | null | undefined): string | null {
  if (!logoUrl || logoUrl.trim() === '') return null;
  if (logoUrl.startsWith('http://') || logoUrl.startsWith('https://')) {
    return logoUrl;
  }
  // Ensure the path starts with / for proper URL construction
  const path = logoUrl.startsWith('/') ? logoUrl : `/${logoUrl}`;
  return `${API_BASE_URL}${path}`;
}

/**
 * Clear the cache (useful after updating settings)
 */
export function clearPlatformSettingsCache() {
  cachedSettings = null;
  settingsPromise = null;
}
