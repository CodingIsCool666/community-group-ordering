import { twMerge } from 'tailwind-merge';

export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'outline' | 'subtle' | 'inverse';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const baseClasses =
  'btn relative transition-transform duration-150 ease-out touch-manipulation select-none active:translate-y-[1px] active:scale-[0.97] data-[pressed=true]:translate-y-[1px] data-[pressed=true]:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-white';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'btn-primary border-transparent bg-[var(--primary)] text-[var(--primary-foreground)]',
  ghost:
    'btn-ghost border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
  danger:
    'btn-danger border border-rose-500 bg-rose-500 text-white hover:border-rose-600 hover:bg-rose-600',
  outline:
    'btn-ghost border border-slate-300 bg-transparent text-slate-700 hover:border-slate-400 hover:bg-slate-50',
  subtle:
    'btn-ghost border-transparent bg-[var(--muted)] text-slate-700 hover:bg-slate-200/80',
  inverse:
    'btn-inverse border border-white/60 bg-white text-slate-900 hover:bg-slate-100',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3 py-2.5 text-base',
  md: 'min-h-[48px] px-4 py-3 text-base',
  lg: 'min-h-[52px] px-5 py-3 text-lg',
  icon: 'min-h-[48px] min-w-[48px] rounded-full p-0 text-base',
};

export const buttonClasses = ({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) => twMerge(baseClasses, variantClasses[variant], sizeClasses[size], className);
