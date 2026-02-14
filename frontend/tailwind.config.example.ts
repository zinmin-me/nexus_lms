/**
 * Tailwind CSS Configuration Example
 * 
 * This is an example configuration for Tailwind CSS v4.
 * If you're using Tailwind v3, adjust accordingly.
 * 
 * For Tailwind v4, theme configuration is done via CSS variables
 * in globals.css using @theme inline.
 * 
 * For Tailwind v3, you would use:
 */

/*
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class', // Use class strategy for dark mode
  theme: {
    extend: {
      colors: {
        // Map CSS variables to Tailwind colors
        bg: 'var(--bg)',
        'bg-secondary': 'var(--bg-secondary)',
        surface: 'var(--surface)',
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          light: 'var(--primary-light)',
          dark: 'var(--primary-dark)',
        },
        secondary: {
          DEFAULT: 'var(--secondary)',
          hover: 'var(--secondary-hover)',
          light: 'var(--secondary-light)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
        },
        success: {
          DEFAULT: 'var(--success)',
          light: 'var(--success-light)',
          dark: 'var(--success-dark)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          light: 'var(--warning-light)',
          dark: 'var(--warning-dark)',
        },
        error: {
          DEFAULT: 'var(--error)',
          light: 'var(--error-light)',
          dark: 'var(--error-dark)',
        },
        info: {
          DEFAULT: 'var(--info)',
          light: 'var(--info-light)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          inverse: 'var(--text-inverse)',
        },
        border: {
          DEFAULT: 'var(--border)',
          light: 'var(--border-light)',
          dark: 'var(--border-dark)',
        },
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        DEFAULT: 'var(--shadow)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
    },
  },
  plugins: [],
};

export default config;
*/

/**
 * USAGE IN COMPONENTS:
 * 
 * Instead of hard-coding colors, use the CSS variables:
 * 
 * // Background
 * className="bg-[var(--bg)]"
 * className="bg-[var(--surface)]"
 * 
 * // Text
 * className="text-[var(--text-primary)]"
 * className="text-[var(--text-secondary)]"
 * 
 * // Primary button
 * className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--text-inverse)]"
 * 
 * // Border
 * className="border border-[var(--border)]"
 * 
 * // Status colors
 * className="bg-[var(--success-light)] text-[var(--success-dark)]"
 * 
 * Or use Tailwind's arbitrary values with the CSS variables:
 * className="bg-[var(--primary)]"
 */
