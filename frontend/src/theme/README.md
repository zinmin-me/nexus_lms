# Nexus LMS Theme System

A comprehensive, production-ready dark/light mode theme system optimized for learning management systems.

## Architecture

### File Structure
```
src/theme/
├── tokens.ts      # Semantic token definitions
├── light.ts       # Light theme color values
├── dark.ts        # Dark theme color values
└── README.md      # This file

src/contexts/
└── theme-context.tsx  # Theme provider and context

src/components/theme/
└── theme-toggle.tsx   # Theme toggle component
```

## Design Philosophy

### Light Mode
- **Background**: Soft slate (#F8FAFC) - Reduces eye strain during long sessions
- **Surface**: Pure white (#FFFFFF) - Maximum contrast for cards
- **Text**: High contrast (#0F172A) - Excellent readability
- **Primary**: Professional blue (#2563EB) - Trustworthy, modern

### Dark Mode
- **Background**: Deep blue-gray (#0B1220) - Comfortable for extended use
- **Surface**: Slate-900 (#0F172A) - Subtle elevation without harsh contrast
- **Text**: Soft white (#E5E7EB) - Readable without being harsh
- **Primary**: Brighter blue (#3B82F6) - Better visibility in dark mode

## Key Features

1. **Semantic Tokens**: Colors are defined by purpose, not by value
2. **System Preference**: Automatically detects and follows OS theme
3. **Persistence**: User preference saved in localStorage
4. **Smooth Transitions**: 0.2s ease transitions for theme changes
5. **Accessibility**: WCAG AA contrast ratios maintained
6. **LMS-Optimized**: Colors chosen for learning contexts

## Usage

### Basic Usage

```tsx
import { useTheme } from '@/contexts/theme-context';

function MyComponent() {
  const { theme, toggleTheme } = useTheme();
  
  return (
    <div className="bg-[var(--surface)] text-[var(--text-primary)]">
      <button onClick={toggleTheme}>
        Current theme: {theme}
      </button>
    </div>
  );
}
```

### Using CSS Variables

```tsx
// Background
<div className="bg-[var(--bg)]">...</div>
<div className="bg-[var(--surface)]">...</div>

// Text
<p className="text-[var(--text-primary)]">Primary text</p>
<p className="text-[var(--text-secondary)]">Secondary text</p>

// Primary button
<button className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--text-inverse)]">
  Click me
</button>

// Status colors
<div className="bg-[var(--success-light)] text-[var(--success-dark)]">
  Success message
</div>

// Borders
<div className="border border-[var(--border)]">...</div>
```

### Theme Toggle Component

```tsx
import { ThemeToggle } from '@/components/theme/theme-toggle';

function Navbar() {
  return (
    <nav>
      <ThemeToggle />
    </nav>
  );
}
```

## Color System

### Semantic Tokens

- `--bg`: Main background
- `--surface`: Card/elevated surface background
- `--primary`: Primary brand color
- `--secondary`: Secondary accent color
- `--accent`: Success/positive actions
- `--success`, `--warning`, `--error`, `--info`: Status colors
- `--text-primary`, `--text-secondary`, `--text-muted`: Text hierarchy
- `--border`: Border colors
- `--focus`, `--focus-ring`: Focus states
- `--shadow-*`: Shadow definitions
- `--overlay`: Modal/overlay background

## Accessibility

- **Contrast Ratios**: All text meets WCAG AA standards
- **Focus States**: Clear focus indicators with `--focus-ring`
- **No Pure Black/White**: Soft backgrounds reduce eye strain
- **Color Blind Friendly**: Status colors use shape and text, not just color

## LMS-Specific Optimizations

### Student Learning Pages
- Soft backgrounds reduce eye strain during long sessions
- High text contrast for readability
- Comfortable dark mode for night learning

### Instructor Dashboards
- Clear visual hierarchy
- Status colors for analytics
- Professional appearance

### Admin Panels
- High contrast for data tables
- Clear status indicators
- Professional, trustworthy appearance

## Integration

The theme system is automatically integrated via:
1. `ThemeProvider` in `app/layout.tsx`
2. CSS variables in `globals.css`
3. `ThemeToggle` component in navbar

## Future Enhancements

- Custom theme builder (admin can customize colors)
- High contrast mode
- Reduced motion mode
- Per-user theme preferences (stored in database)
