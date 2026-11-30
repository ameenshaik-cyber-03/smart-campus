import React, { forwardRef } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  className,
  id,
  ...props
}, ref) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <div className="absolute left-3 text-campus-muted dark:text-dark-muted pointer-events-none">
            {leftIcon}
          </div>
        )}
        <input
          ref={ref}
          id={inputId}
          className={twMerge(
            clsx(
              'w-full rounded-lg border bg-campus-card px-3.5 py-2 text-sm text-campus-text transition-all placeholder:text-campus-muted focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-dark-card dark:text-dark-text dark:placeholder:text-dark-muted',
              leftIcon ? 'pl-9' : '',
              rightIcon ? 'pr-10' : '',
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-campus-border dark:border-dark-border',
              className
            )
          )}
          {...props}
        />
        {rightIcon && (
          <div className="absolute right-3 flex items-center text-campus-muted dark:text-dark-muted">
            {rightIcon}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}
      {helperText && !error && <p className="text-xs text-campus-muted dark:text-dark-muted">{helperText}</p>}
    </div>
  );
});

Input.displayName = 'Input';
