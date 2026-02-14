/**
 * Dark Theme Configuration
 * 
 * Optimized for:
 * - Extended learning sessions (reduced eye strain)
 * - Night-time usage
 * - Professional dashboards and analytics
 * - High contrast for readability without harsh brightness
 * - Modern, premium appearance
 */

export const darkTheme = {
  // Background colors
  '--bg': '#0B1220', // Custom dark blue-gray - Deep, comfortable background
  '--bg-secondary': '#0F172A', // Slate-900 - Slightly lighter for variation
  '--surface': '#0F172A', // Slate-900 - Cards and elevated surfaces
  '--surface-hover': '#1E293B', // Slate-800 - Hover state with subtle lift
  
  // Primary colors (Blue)
  '--primary': '#3B82F6', // Blue-500 - Brighter for dark mode visibility
  '--primary-hover': '#60A5FA', // Blue-400 - Lighter on hover
  '--primary-light': '#1E3A8A', // Blue-900 - Dark variant for backgrounds
  '--primary-dark': '#2563EB', // Blue-600 - Standard primary
  
  // Secondary colors (Cyan/Sky)
  '--secondary': '#38BDF8', // Sky-400 - Bright, modern
  '--secondary-hover': '#0EA5E9', // Sky-500 - Slightly darker on hover
  '--secondary-light': '#0C4A6E', // Sky-900 - Dark variant for backgrounds
  
  // Accent colors (Success/Green)
  '--accent': '#22C55E', // Green-500 - Same as light for consistency
  '--accent-hover': '#4ADE80', // Green-400 - Lighter on hover
  
  // Status colors
  '--success': '#22C55E', // Green-500
  '--success-light': '#14532D', // Green-900 - Dark backgrounds
  '--success-dark': '#4ADE80', // Green-400 - Lighter variant
  
  '--warning': '#FBBF24', // Amber-400 - Brighter for dark mode
  '--warning-light': '#78350F', // Amber-900 - Dark backgrounds
  '--warning-dark': '#FCD34D', // Amber-300 - Lighter variant
  
  '--error': '#F87171', // Red-400 - Softer red for dark mode
  '--error-light': '#7F1D1D', // Red-900 - Dark backgrounds
  '--error-dark': '#FCA5A5', // Red-300 - Lighter variant
  
  '--info': '#60A5FA', // Blue-400
  '--info-light': '#1E3A8A', // Blue-900 - Dark backgrounds
  
  // Text colors
  '--text-primary': '#E5E7EB', // Slate-200 - High contrast, readable
  '--text-secondary': '#CBD5E1', // Slate-300 - Secondary text
  '--text-muted': '#94A3B8', // Slate-400 - Muted text (same as light for consistency)
  '--text-inverse': '#0F172A', // Dark text on light backgrounds
  
  // Border colors
  '--border': '#1E293B', // Slate-800 - Visible but not harsh
  '--border-light': '#0F172A', // Slate-900 - Very subtle borders
  '--border-dark': '#334155', // Slate-700 - More visible borders
  
  // Interactive states
  '--focus': '#60A5FA', // Blue-400 - Bright focus ring for dark mode
  '--focus-ring': 'rgba(96, 165, 250, 0.3)', // Blue-400 with opacity
  
  // Shadows (lighter shadows for dark mode)
  '--shadow': '0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px 0 rgba(0, 0, 0, 0.2)',
  '--shadow-sm': '0 1px 2px 0 rgba(0, 0, 0, 0.2)',
  '--shadow-md': '0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -1px rgba(0, 0, 0, 0.2)',
  '--shadow-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -2px rgba(0, 0, 0, 0.3)',
  
  // Overlay
  '--overlay': 'rgba(0, 0, 0, 0.7)', // Darker overlay for better contrast in dark mode
} as const;

export type DarkTheme = typeof darkTheme;
