export type ThemeChoice = 'dark' | 'light' | 'system';

const THEME_KEY = 'kestrel_theme';

export function resolveTheme(choice: ThemeChoice, systemIsLight: boolean): 'dark' | 'light' {
  if (choice === 'system') return systemIsLight ? 'light' : 'dark';
  return choice;
}

export function parseTheme(raw: string | null): ThemeChoice {
  return raw === 'light' || raw === 'system' ? raw : 'dark';
}

export const themeService = {
  get(): ThemeChoice {
    try {
      return parseTheme(localStorage.getItem(THEME_KEY));
    } catch {
      return 'dark';
    }
  },

  apply(choice: ThemeChoice = themeService.get()): void {
    const theme = resolveTheme(choice, window.matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#f7f7f8' : '#0b0d0a');
  },

  set(choice: ThemeChoice): void {
    try {
      localStorage.setItem(THEME_KEY, choice);
    } catch {}
    themeService.apply(choice);
  },
};
