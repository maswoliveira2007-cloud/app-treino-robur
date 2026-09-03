import { THEME_KEY } from './storage.ts';

export type Theme = 'light' | 'dark';

export function resolveThemePreference(value: string | null): Theme {
  return value === 'dark' ? 'dark' : 'light';
}

export function loadTheme(): Theme {
  if (typeof localStorage === 'undefined') return 'light';
  return resolveThemePreference(localStorage.getItem(THEME_KEY));
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem(THEME_KEY, theme);
}
