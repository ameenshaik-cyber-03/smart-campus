import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { motion, type HTMLMotionProps } from 'motion/react';

interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children?: React.ReactNode;
  hoverable?: boolean;
  tactile?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  hoverable = false,
  tactile = true,
  ...props
}) => {
  return (
    <motion.div
      whileHover={hoverable ? { y: -2, transition: { type: 'spring', stiffness: 400, damping: 25 } } : undefined}
      className={twMerge(
        clsx(
          'rounded-2xl border border-campus-border bg-campus-card p-5 dark:border-dark-border dark:bg-dark-card transition-colors',
          tactile ? 'shadow-tactile dark:shadow-card' : 'shadow-subtle',
          hoverable && 'hover:shadow-elevated hover:border-brand-300/80 dark:hover:border-brand-700/80 cursor-pointer',
          className
        )
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
};
