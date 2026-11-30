import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Loader2 } from 'lucide-react';
import { motion, type HTMLMotionProps } from 'motion/react';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className,
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer';

  const variants = {
    primary:
      'bg-brand-500 hover:bg-brand-600 text-white shadow-glow-brand border border-brand-400/30 focus:ring-brand-400 dark:bg-brand-600 dark:hover:bg-brand-500',
    secondary:
      'bg-campus-subtle hover:bg-campus-border/70 text-campus-text border border-campus-border shadow-subtle focus:ring-brand-400 dark:bg-dark-card dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-subtle',
    outline:
      'border border-campus-border bg-white/70 hover:bg-campus-subtle text-campus-text shadow-subtle focus:ring-brand-400 dark:bg-dark-card/60 dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-card',
    ghost:
      'text-campus-text hover:bg-campus-subtle focus:ring-brand-400 dark:text-dark-text dark:hover:bg-dark-card',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-sm border border-rose-500/30 focus:ring-rose-400',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5',
  };

  const isDisabled = disabled || isLoading;

  return (
    <motion.button
      whileHover={isDisabled ? undefined : { y: -1 }}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 450, damping: 28 }}
      className={twMerge(clsx(baseStyles, variants[variant], sizes[size], className))}
      disabled={isDisabled}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : leftIcon}
      {children}
      {!isLoading && rightIcon}
    </motion.button>
  );
};
