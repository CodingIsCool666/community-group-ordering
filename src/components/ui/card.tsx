'use client';

import { forwardRef, type HTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  padding?: 'sm' | 'md' | 'lg';
};

const paddingMap: Record<NonNullable<CardProps['padding']>, string> = {
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, padding = 'md', ...rest }, ref) => (
    <div
      ref={ref}
      className={twMerge('card shadow-[var(--shadow-soft)]', paddingMap[padding], className)}
      {...rest}
    />
  ),
);

Card.displayName = 'Card';

export default Card;
