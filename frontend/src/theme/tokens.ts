/**
 * Semantic Theme Tokens
 * 
 * These tokens define the semantic meaning of colors and values
 * used throughout the application. They are mapped to actual
 * color values in light.ts and dark.ts theme files.
 */

export const semanticTokens = {
  // Background colors
  bg: '--bg',
  bgSecondary: '--bg-secondary',
  surface: '--surface',
  surfaceHover: '--surface-hover',
  
  // Primary colors
  primary: '--primary',
  primaryHover: '--primary-hover',
  primaryLight: '--primary-light',
  primaryDark: '--primary-dark',
  
  // Secondary colors
  secondary: '--secondary',
  secondaryHover: '--secondary-hover',
  secondaryLight: '--secondary-light',
  
  // Accent colors
  accent: '--accent',
  accentHover: '--accent-hover',
  
  // Status colors
  success: '--success',
  successLight: '--success-light',
  successDark: '--success-dark',
  warning: '--warning',
  warningLight: '--warning-light',
  warningDark: '--warning-dark',
  error: '--error',
  errorLight: '--error-light',
  errorDark: '--error-dark',
  info: '--info',
  infoLight: '--info-light',
  
  // Text colors
  textPrimary: '--text-primary',
  textSecondary: '--text-secondary',
  textMuted: '--text-muted',
  textInverse: '--text-inverse',
  
  // Border colors
  border: '--border',
  borderLight: '--border-light',
  borderDark: '--border-dark',
  
  // Interactive states
  focus: '--focus',
  focusRing: '--focus-ring',
  
  // Shadows
  shadow: '--shadow',
  shadowSm: '--shadow-sm',
  shadowMd: '--shadow-md',
  shadowLg: '--shadow-lg',
  
  // Overlay
  overlay: '--overlay',
} as const;

export type SemanticToken = typeof semanticTokens[keyof typeof semanticTokens];
