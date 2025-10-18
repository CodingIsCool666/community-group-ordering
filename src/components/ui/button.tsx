'use client';

import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { buttonClasses, type ButtonVariant, type ButtonSize } from './button-classes';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', className, type = 'button', ...rest }, ref) => (
    <button
      ref={ref}
      type={type}
      className={buttonClasses({ variant, size, className })}
      {...rest}
    />
  ),
);

Button.displayName = 'Button';

export default Button;
