import React from 'react';
import { Sun, Moon, Laptop } from 'lucide-react';
import { motion } from 'motion/react';
import { useThemeStore } from '../../stores/themeStore';

export const ThemeToggle: React.FC = () => {
  const { theme, setTheme } = useThemeStore();

  const modes = [
    { value: 'light' as const, icon: Sun, title: 'Light theme' },
    { value: 'dark' as const, icon: Moon, title: 'Dark theme' },
    { value: 'system' as const, icon: Laptop, title: 'System default' },
  ];

  return (
    <div className="inline-flex items-center rounded-xl border border-campus-border bg-campus-subtle p-1 dark:border-dark-border dark:bg-dark-subtle">
      {modes.map((m) => {
        const Icon = m.icon;
        const isActive = theme === m.value;
        return (
          <button
            key={m.value}
            type="button"
            onClick={() => setTheme(m.value)}
            title={m.title}
            className={`relative z-10 p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
              isActive
                ? 'text-brand-600 dark:text-brand-400'
                : 'text-campus-muted hover:text-campus-text dark:text-dark-muted dark:hover:text-dark-text'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="topbar-theme-pill"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-lg bg-white shadow-subtle border border-campus-border/60 dark:bg-dark-card dark:border-dark-border"
              />
            )}
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
};
