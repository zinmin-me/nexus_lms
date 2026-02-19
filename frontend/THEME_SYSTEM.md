# Ulearn Academy Theme System Documentation

## Overview

A comprehensive, production-ready dark/light mode theme system optimized for learning management systems. The system provides smooth transitions, system preference detection, and persistent user preferences.

## Architecture

### File Structure

```
src/
├── theme/
│   ├── tokens.ts          # Semantic token definitions
│   ├── light.ts           # Light theme color values
│   ├── dark.ts            # Dark theme color values
│   └── README.md          # Theme documentation
├── contexts/
│   └── theme-context.tsx  # Theme provider and React context
├── components/
│   └── theme/
│       └── theme-toggle.tsx  # Theme toggle button component
└── hooks/
    └── use-theme-colors.ts    # Utility hook for CSS variables
```

## Design Philosophy

### Light Mode

- **Background**: `#F8FAFC` (Slate-50) - Soft, comfortable background that reduces eye strain
- **Surface**: `#FFFFFF` (Pure white) - Maximum contrast for cards and elevated surfaces
- **Text Primary**: `#0F172A` (Slate-900) - High contrast for excellent readability
- **Primary**: `#2563EB` (Blue-600) - Professional, trustworthy brand color

**Optimized for:**

- Daytime learning sessions
- High contrast readability
- Professional appearance
- Reduced eye strain

### Dark Mode

- **Background**: `#0B1220` (Custom dark blue-gray) - Deep, comfortable for extended use
- **Surface**: `#0F172A` (Slate-900) - Subtle elevation without harsh contrast
- **Text Primary**: `#E5E7EB` (Slate-200) - Readable without being harsh
- **Primary**: `#3B82F6` (Blue-500) - Brighter for better visibility in dark mode

**Optimized for:**

- Extended learning sessions (reduced eye strain)
- Night-time usage
- Professional dashboards and analytics
- Modern, premium appearance

## Key Features

1. **Semantic Tokens**: Colors defined by purpose, not by value
2. **System Preference**: Automatically detects and follows OS theme
3. **Persistence**: User preference saved in localStorage
4. **Smooth Transitions**: 0.2s ease transitions for theme changes
5. **No Flash**: Script prevents flash of unstyled content (FOUC)
6. **Accessibility**: WCAG AA contrast ratios maintained
7. **LMS-Optimized**: Colors chosen specifically for learning contexts

## Usage

### Basic Theme Hook

```tsx
import { useTheme } from "@/contexts/theme-context";

function MyComponent() {
  const { theme, themeMode, toggleTheme, setThemeMode } = useTheme();

  return (
    <div>
      <p>Current theme: {theme}</p>
      <p>Theme mode: {themeMode}</p>
      <button onClick={toggleTheme}>Toggle Theme</button>
      <button onClick={() => setThemeMode("system")}>Use System</button>
      <button onClick={() => setThemeMode("light")}>Light</button>
      <button onClick={() => setThemeMode("dark")}>Dark</button>
    </div>
  );
}
```

### Using CSS Variables in Components

```tsx
// Background colors
<div className="bg-[var(--bg)]">Main background</div>
<div className="bg-[var(--surface)]">Card background</div>

// Text colors
<p className="text-[var(--text-primary)]">Primary text</p>
<p className="text-[var(--text-secondary)]">Secondary text</p>
<p className="text-[var(--text-muted)]">Muted text</p>

// Primary button
<button className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--text-inverse)]">
  Click me
</button>

// Status colors
<div className="bg-[var(--success-light)] text-[var(--success-dark)]">
  Success message
</div>
<div className="bg-[var(--warning-light)] text-[var(--warning-dark)]">
  Warning message
</div>
<div className="bg-[var(--error-light)] text-[var(--error-dark)]">
  Error message
</div>

// Borders
<div className="border border-[var(--border)]">Bordered content</div>

// Shadows
<div className="shadow-[var(--shadow-md)]">Card with shadow</div>
```

### Using the Theme Toggle Component

```tsx
import { ThemeToggle } from "@/components/theme/theme-toggle";

function Navbar() {
  return (
    <nav>
      <ThemeToggle />
    </nav>
  );
}
```

### Using Theme Colors Hook

```tsx
import { useThemeColors } from "@/hooks/use-theme-colors";

function MyComponent() {
  const colors = useThemeColors();

  return (
    <div
      style={{
        backgroundColor: colors.surface,
        color: colors.textPrimary,
        borderColor: colors.border,
      }}
    >
      Styled with theme colors
    </div>
  );
}
```

## Color System Reference

### Background Colors

- `--bg`: Main background color
- `--bg-secondary`: Secondary background (subtle variation)
- `--surface`: Card/elevated surface background
- `--surface-hover`: Hover state for surfaces

### Primary Colors

- `--primary`: Primary brand color
- `--primary-hover`: Primary color on hover
- `--primary-light`: Light variant for backgrounds
- `--primary-dark`: Dark variant

### Secondary Colors

- `--secondary`: Secondary accent color
- `--secondary-hover`: Secondary on hover
- `--secondary-light`: Light variant

### Accent Colors

- `--accent`: Success/positive actions
- `--accent-hover`: Accent on hover

### Status Colors

- `--success`, `--success-light`, `--success-dark`
- `--warning`, `--warning-light`, `--warning-dark`
- `--error`, `--error-light`, `--error-dark`
- `--info`, `--info-light`

### Text Colors

- `--text-primary`: Main text color (high contrast)
- `--text-secondary`: Secondary text
- `--text-muted`: Muted/less important text
- `--text-inverse`: Inverse text (for dark backgrounds)

### Border Colors

- `--border`: Standard border color
- `--border-light`: Subtle borders
- `--border-dark`: More visible borders

### Interactive States

- `--focus`: Focus ring color
- `--focus-ring`: Focus ring with opacity

### Shadows

- `--shadow-sm`: Small shadow
- `--shadow`: Default shadow
- `--shadow-md`: Medium shadow
- `--shadow-lg`: Large shadow

### Overlay

- `--overlay`: Modal/overlay background

## Integration Points

### 1. Root Layout (`app/layout.tsx`)

- ThemeProvider wraps the entire app
- Inline script prevents FOUC
- `suppressHydrationWarning` on `<html>` to prevent hydration warnings

### 2. Global CSS (`app/globals.css`)

- CSS variables defined with light theme defaults
- Variables updated dynamically by ThemeProvider
- Smooth transitions on body element

### 3. Navbar (`components/layout/navbar.tsx`)

- ThemeToggle component added next to LanguageSwitcher

### 4. Panel Layouts

- Admin, Instructor, and Student layouts include ThemeToggle
- Positioned next to LanguageSwitcher in top-right

## Accessibility

### Contrast Ratios

All text colors meet WCAG AA standards:

- Light mode: `--text-primary` on `--bg`: 15.8:1
- Dark mode: `--text-primary` on `--bg`: 12.6:1

### Focus States

- Clear focus indicators with `--focus-ring`
- Visible focus rings for keyboard navigation

### Color Independence

- Status indicators use shape and text, not just color
- Icons and labels accompany color-coded elements

## LMS-Specific Optimizations

### Student Learning Pages

- Soft backgrounds reduce eye strain during long sessions
- High text contrast for readability
- Comfortable dark mode for night learning
- Smooth transitions prevent distraction

### Instructor Dashboards

- Clear visual hierarchy
- Status colors for analytics and metrics
- Professional appearance
- Readable charts and graphs

### Admin Panels

- High contrast for data tables
- Clear status indicators
- Professional, trustworthy appearance
- Easy to scan large amounts of data

## Technical Details

### Theme Persistence

- Stored in `localStorage` with key `ulearn-academy-theme`
- Values: `'light'`, `'dark'`, or `'system'`
- Automatically applied on page load

### System Theme Detection

- Uses `window.matchMedia('(prefers-color-scheme: dark)')`
- Listens for system theme changes
- Updates automatically when system preference changes

### FOUC Prevention

- Inline script in `<head>` runs before React hydration
- Applies theme class immediately
- Prevents flash of unstyled content

### Tailwind Integration

- Uses `dark:` class strategy
- CSS variables work seamlessly with Tailwind
- Can use both `dark:` classes and CSS variables

## Migration Guide

### Replacing Hard-coded Colors

**Before:**

```tsx
<div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50">
```

**After:**

```tsx
<div className="bg-[var(--surface)] text-[var(--text-primary)]">
```

### Replacing Status Colors

**Before:**

```tsx
<div className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
```

**After:**

```tsx
<div className="bg-[var(--success-light)] text-[var(--success-dark)]">
```

## Future Enhancements

- Custom theme builder (admin can customize colors)
- High contrast mode for accessibility
- Reduced motion mode
- Per-user theme preferences (stored in database)
- Theme presets (e.g., "Ocean", "Forest", "Sunset")
- Automatic theme switching based on time of day

## Best Practices

1. **Always use CSS variables** instead of hard-coding colors
2. **Use semantic tokens** (`--primary`, `--success`) instead of color names
3. **Test in both themes** during development
4. **Maintain contrast ratios** when adding new colors
5. **Use the theme toggle** to verify components in both modes
6. **Consider accessibility** when choosing color combinations

## Troubleshooting

### Theme not applying

- Check that ThemeProvider wraps your component tree
- Verify CSS variables are defined in globals.css
- Check browser console for JavaScript errors

### Flash of unstyled content

- Ensure inline script is in `<head>` of layout
- Check that `suppressHydrationWarning` is on `<html>`
- Verify script runs before React hydration

### Theme toggle not working

- Ensure ThemeProvider is in the component tree
- Check localStorage permissions
- Verify theme context is properly exported
