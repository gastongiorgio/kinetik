export type Theme = 'light' | 'dark';

export const DEFAULT_THEME: Theme = 'dark';

export const THEME_STORAGE_KEY = 'kinetik.theme';

export function readTheme(): Theme {
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);

    if (storedTheme === 'light' || storedTheme === 'dark') {
      return storedTheme;
    }
  } catch {
    // El almacenamiento puede no estar disponible.
  }

  return DEFAULT_THEME;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // El tema sigue funcionando aunque no pueda persistirse.
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}
