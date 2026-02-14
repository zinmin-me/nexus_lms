'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { lightTheme } from '@/theme/light';
import { darkTheme } from '@/theme/dark';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: 'light' | 'dark';
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'nexus-lms-theme';

/**
 * Get system theme preference
 */
function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Apply theme CSS variables to document root
 */
function applyTheme(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  
  const root = document.documentElement;
  const themeColors = theme === 'light' ? lightTheme : darkTheme;
  
  // Apply all CSS variables
  Object.entries(themeColors).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
  
  // Update data-theme attribute for potential future use
  root.setAttribute('data-theme', theme);
  
  // Update class for Tailwind dark mode (class strategy)
  // This is critical for Tailwind's dark: variant to work
  if (theme === 'dark') {
    if (!root.classList.contains('dark')) {
      root.classList.add('dark');
    }
  } else {
    root.classList.remove('dark');
  }
  
  // Force a reflow to ensure styles are applied
  void root.offsetHeight;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Initialize theme mode from localStorage or default to 'system'
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'system';
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      return (stored as ThemeMode) || 'system';
    } catch {
      return 'system';
    }
  });
  
  // Helper to resolve theme from mode
  const resolveTheme = useCallback((mode: ThemeMode): 'light' | 'dark' => {
    if (mode === 'system') {
      return getSystemTheme();
    }
    return mode;
  }, []);
  
  // Initialize resolved theme
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const mode = (() => {
        try {
          const stored = localStorage.getItem(THEME_STORAGE_KEY);
          return (stored as ThemeMode) || 'system';
        } catch {
          return 'system';
        }
      })();
      
      if (mode === 'system') {
        return getSystemTheme();
      }
      return mode;
    } catch {
      return 'light';
    }
  });
  
  // Apply theme on mount and when themeMode changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    let resolvedTheme: 'light' | 'dark';
    let cleanup: (() => void) | undefined;
    
    if (themeMode === 'system') {
      resolvedTheme = getSystemTheme();
      
      // Listen for system theme changes
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = (e: MediaQueryListEvent) => {
        const newTheme = e.matches ? 'dark' : 'light';
        setTheme(newTheme);
        applyTheme(newTheme);
      };
      
      mediaQuery.addEventListener('change', handleChange);
      
      cleanup = () => {
        mediaQuery.removeEventListener('change', handleChange);
      };
    } else {
      resolvedTheme = themeMode;
    }
    
    setTheme(resolvedTheme);
    applyTheme(resolvedTheme);
    
    return cleanup;
  }, [themeMode]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    let newMode: ThemeMode;
    
    if (themeMode === 'system') {
      // If system, switch to opposite of current theme
      newMode = theme === 'light' ? 'dark' : 'light';
    } else {
      // Toggle between light and dark
      newMode = themeMode === 'light' ? 'dark' : 'light';
    }
    
    setThemeMode(newMode);
    
    // Immediately apply the new theme (don't wait for useEffect)
    const resolvedTheme = newMode === 'system' ? getSystemTheme() : newMode;
    setTheme(resolvedTheme);
    applyTheme(resolvedTheme);
  }, [themeMode, theme]);

  return (
    <ThemeContext.Provider value={{ theme, themeMode, setThemeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
