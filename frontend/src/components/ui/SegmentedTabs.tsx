import React from 'react';
import { motion } from 'motion/react';
import { clsx } from 'clsx';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedTabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      className={clsx(
        'inline-flex items-center rounded-xl border border-campus-border bg-campus-subtle p-1 dark:border-dark-border dark:bg-dark-subtle',
        className
      )}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={clsx(
              'relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors select-none cursor-pointer',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              isActive
                ? 'text-campus-text dark:text-dark-text'
                : 'text-campus-muted hover:text-campus-text dark:text-dark-muted dark:hover:text-dark-text'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-lg bg-white shadow-subtle border border-campus-border/60 dark:bg-dark-card dark:border-dark-border"
              />
            )}
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
