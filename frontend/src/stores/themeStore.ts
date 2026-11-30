import { create } from 'zustand';

export type Theme = 'light' | 'dark' | 'system';

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  initTheme: () => void;
}

const applyThemeToDOM = (theme: Theme) => {
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

  if (theme === 'dark' || (theme === 'system' && systemDark)) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
};

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: (localStorage.getItem('smart_campus_theme') as Theme) || 'system',

  setTheme: (theme: Theme) => {
    localStorage.setItem('smart_campus_theme', theme);
    applyThemeToDOM(theme);
    set({ theme });
  },

  initTheme: () => {
    const saved = (localStorage.getItem('smart_campus_theme') as Theme) || 'system';
    applyThemeToDOM(saved);
    set({ theme: saved });

    // Match media listener for system mode changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (get().theme === 'system') {
        applyThemeToDOM('system');
      }
    });
  },
}));
