'use client';

import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { twMerge } from 'tailwind-merge';

export type InputProps = InputHTMLAttributes<HTMLInputElement>;
export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;
export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...rest }, ref) => (
    <input ref={ref} className={twMerge('input', className)} {...rest} />
  ),
);

Input.displayName = 'Input';

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, ...rest }, ref) => (
    <select ref={ref} className={twMerge('select', className)} {...rest} />
  ),
);

Select.displayName = 'Select';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, rows = 3, ...rest }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      className={twMerge('textarea resize-none', className)}
      {...rest}
    />
  ),
);

Textarea.displayName = 'Textarea';

export const Label = ({
  className,
  children,
  htmlFor,
}: {
  className?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) => (
  <label htmlFor={htmlFor} className={twMerge('label', className)}>
    {children}
  </label>
);

export const HelperText = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => <p className={twMerge('helper', className)}>{children}</p>;

export const ErrorText = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => <p className={twMerge('error', className)}>{children}</p>;
