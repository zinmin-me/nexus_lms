/**
 * Light Theme Configuration
 * 
 * Optimized for:
 * - Daytime learning sessions
 * - High contrast for readability
 * - Professional, clean appearance
 * - Reduced eye strain with soft backgrounds
 */

export const lightTheme = {
  // Background colors
  '--bg': '#F8FAFC', // Slate-50 - Soft, comfortable background
  '--bg-secondary': '#F1F5F9', // Slate-100 - Subtle variation
  '--surface': '#FFFFFF', // Pure white for cards and elevated surfaces
  '--surface-hover': '#F8FAFC', // Subtle hover state
  
  // Primary colors (Blue)
  '--primary': '#2563EB', // Blue-600 - Professional, trustworthy
  '--primary-hover': '#1D4ED8', // Blue-700 - Darker on hover
  '--primary-light': '#DBEAFE', // Blue-100 - Light backgrounds
  '--primary-dark': '#1E40AF', // Blue-800 - Darker variant
  
  // Secondary colors (Cyan/Sky)
  '--secondary': '#0EA5E9', // Sky-500 - Fresh, modern
  '--secondary-hover': '#0284C7', // Sky-600 - Darker on hover
  '--secondary-light': '#E0F2FE', // Sky-100 - Light backgrounds
  
  // Accent colors (Success/Green)
  '--accent': '#22C55E', // Green-500 - Success, positive actions
  '--accent-hover': '#16A34A', // Green-600 - Darker on hover
  
  // Status colors
  '--success': '#22C55E', // Green-500
  '--success-light': '#D1FAE5', // Green-100 - Light backgrounds
  '--success-dark': '#16A34A', // Green-600 - Darker variant
  
  '--warning': '#F59E0B', // Amber-500
  '--warning-light': '#FEF3C7', // Amber-100 - Light backgrounds
  '--warning-dark': '#D97706', // Amber-600 - Darker variant
  
  '--error': '#EF4444', // Red-500
  '--error-light': '#FEE2E2', // Red-100 - Light backgrounds
  '--error-dark': '#DC2626', // Red-600 - Darker variant
  
  '--info': '#3B82F6', // Blue-500
  '--info-light': '#DBEAFE', // Blue-100 - Light backgrounds
  
  // Text colors
  '--text-primary': '#0F172A', // Slate-900 - High contrast for readability
  '--text-secondary': '#475569', // Slate-600 - Secondary text
  '--text-muted': '#94A3B8', // Slate-400 - Muted, less important text
  '--text-inverse': '#FFFFFF', // White text on dark backgrounds
  
  // Border colors
  '--border': '#E5E7EB', // Slate-200 - Subtle borders
  '--border-light': '#F1F5F9', // Slate-100 - Very subtle borders
  '--border-dark': '#CBD5E1', // Slate-300 - More visible borders
  
  // Interactive states
  '--focus': '#2563EB', // Blue-600 - Focus ring color
  '--focus-ring': 'rgba(37, 99, 235, 0.2)', // Blue-600 with opacity for focus rings
  
  // Shadows
  '--shadow': '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
  '--shadow-sm': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  '--shadow-md': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
  '--shadow-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
  
  // Overlay
  '--overlay': 'rgba(0, 0, 0, 0.5)', // Semi-transparent black for modals/overlays
} as const;

export type LightTheme = typeof lightTheme;
