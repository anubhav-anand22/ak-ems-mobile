/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 */

import '@/global.css';

import { ColorSchemeName, Platform } from 'react-native';
import { APP_THEMES, AppThemeKey } from './paperTheme';

export const Colors = {
  light: {
    text: '#1F1D2B',
    background: '#FAF8F5',
    backgroundElement: '#F2EFE9',
    backgroundSelected: '#E8E3FA',
    textSecondary: '#615D73',
    primary: '#5B4CE2',
    border: '#E6E0D6',
  },
  dark: {
    text: '#F5F3FA',
    background: '#14131A',
    backgroundElement: '#272433',
    backgroundSelected: '#342E4F',
    textSecondary: '#B0ABC4',
    primary: '#B8AEFF',
    border: '#343045',
  },
} as const;

export function getThemeColors(
  appThemeKey: AppThemeKey,
  scheme: ColorSchemeName,
) {
  const def = APP_THEMES[appThemeKey] ?? APP_THEMES.indigo;
  const p = scheme === 'dark' ? def.dark : def.light;
  return {
    text: p.onSurface,
    background: p.background,
    surface: p.surface,
    backgroundElement: p.surfaceVariant,
    backgroundSelected: p.primaryContainer,
    textSecondary: p.onSurfaceVariant,
    primary: p.primary,
    onPrimary: p.onPrimary,
    onPrimaryContainer: p.onPrimaryContainer,
    border: p.outlineVariant,
  };
}

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  md: 12,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  input: 14,
  card: 18,
  hero: 20,
  dialog: 24,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 720;
