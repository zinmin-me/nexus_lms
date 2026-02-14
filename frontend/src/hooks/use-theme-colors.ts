/**
 * Hook for accessing theme colors as CSS variable strings
 * 
 * Usage:
 * const colors = useThemeColors();
 * <div style={{ backgroundColor: colors.surface, color: colors.textPrimary }}>
 */

export function useThemeColors() {
  return {
    // Backgrounds
    bg: 'var(--bg)',
    bgSecondary: 'var(--bg-secondary)',
    surface: 'var(--surface)',
    surfaceHover: 'var(--surface-hover)',
    
    // Primary
    primary: 'var(--primary)',
    primaryHover: 'var(--primary-hover)',
    primaryLight: 'var(--primary-light)',
    primaryDark: 'var(--primary-dark)',
    
    // Secondary
    secondary: 'var(--secondary)',
    secondaryHover: 'var(--secondary-hover)',
    secondaryLight: 'var(--secondary-light)',
    
    // Accent
    accent: 'var(--accent)',
    accentHover: 'var(--accent-hover)',
    
    // Status
    success: 'var(--success)',
    successLight: 'var(--success-light)',
    successDark: 'var(--success-dark)',
    warning: 'var(--warning)',
    warningLight: 'var(--warning-light)',
    warningDark: 'var(--warning-dark)',
    error: 'var(--error)',
    errorLight: 'var(--error-light)',
    errorDark: 'var(--error-dark)',
    info: 'var(--info)',
    infoLight: 'var(--info-light)',
    
    // Text
    textPrimary: 'var(--text-primary)',
    textSecondary: 'var(--text-secondary)',
    textMuted: 'var(--text-muted)',
    textInverse: 'var(--text-inverse)',
    
    // Border
    border: 'var(--border)',
    borderLight: 'var(--border-light)',
    borderDark: 'var(--border-dark)',
    
    // Interactive
    focus: 'var(--focus)',
    focusRing: 'var(--focus-ring)',
    
    // Overlay
    overlay: 'var(--overlay)',
  };
}
