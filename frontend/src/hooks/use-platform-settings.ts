import { useEffect, useState, useCallback } from 'react';
import { adminSettingsApi } from '@/lib/api/admin-settings';
import { API_BASE_URL } from '@/lib/api/api';

interface PlatformSettings {
  name: string;
  logoUrl: string | null;
}

const defaultSettings: PlatformSettings = {
  name: 'Ulearn Academy',
  logoUrl: null,
};

// Cache for platform settings
let cachedSettings: PlatformSettings | null = null;
let settingsPromise: Promise<PlatformSettings> | null = null;

// Listeners that get notified when cache is cleared
const listeners = new Set<() => void>();

function fetchPlatformSettings(): Promise<PlatformSettings> {
  if (settingsPromise) return settingsPromise;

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
      return defaultSettings;
    })
    .finally(() => {
      settingsPromise = null;
    });

  return settingsPromise;
}

export function usePlatformSettings(): PlatformSettings {
  const [settings, setSettings] = useState<PlatformSettings>(cachedSettings || defaultSettings);

  const refresh = useCallback(() => {
    fetchPlatformSettings().then(setSettings);
  }, []);

  useEffect(() => {
    // On mount, either use cached or fetch
    if (cachedSettings) {
      setSettings(cachedSettings);
    } else {
      refresh();
    }

    // Subscribe to cache-clear events so we re-fetch after settings are saved
    listeners.add(refresh);
    return () => {
      listeners.delete(refresh);
    };
  }, [refresh]);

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
 * Clear the cache and notify all subscribers to re-fetch
 */
export function clearPlatformSettingsCache() {
  cachedSettings = null;
  settingsPromise = null;
  // Notify all mounted usePlatformSettings hooks to re-fetch
  listeners.forEach((fn) => fn());
}

