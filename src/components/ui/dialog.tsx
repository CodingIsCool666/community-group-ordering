'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { twMerge } from 'tailwind-merge';

export type DialogVariant = 'center' | 'bottom' | 'sidebar';

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  variant?: DialogVariant;
  className?: string;
  contentProps?: HTMLAttributes<HTMLDivElement>;
  children: ReactNode;
};

const variantWrapper: Record<DialogVariant, string> = {
  center: 'items-center justify-center',
  bottom: 'items-end justify-end',
  sidebar: 'items-stretch justify-end md:items-stretch',
};

const variantContent: Record<DialogVariant, string> = {
  center:
    'max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[var(--radius)] bg-white p-6 shadow-[var(--shadow-pop)]',
  bottom:
    'w-full max-w-screen-sm overflow-y-auto rounded-t-[var(--radius)] bg-white px-5 pb-6 pt-4 shadow-[var(--shadow-pop)] safe-bottom max-h-[85vh]',
  sidebar:
    'h-full w-full max-w-md overflow-y-auto rounded-l-[var(--radius)] bg-white p-6 shadow-[var(--shadow-pop)] md:rounded-[var(--radius)]',
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  variant = 'center',
  className,
  contentProps,
  children,
}: DialogProps) {
  const portalId = useId();
  const titleId = `${portalId}-title`;
  const descriptionId = `${portalId}-description`;
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    onClose();
    if (previouslyFocused.current) {
      previouslyFocused.current.focus();
    }
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement;
    const { style } = document.body;
    const rootStyle = document.documentElement.style;
    const scrollY = window.scrollY;
    const originalOverflow = style.overflow;
    const originalPosition = style.position;
    const originalTop = style.top;
    const originalWidth = style.width;
    const originalRootOverflow = rootStyle.overflow;
    const originalRootScrollBehavior = rootStyle.scrollBehavior;
    const originalRootTouchAction = rootStyle.touchAction;
    style.overflow = 'hidden';
    style.position = 'fixed';
    style.top = `-${scrollY}px`;
    style.width = '100%';
    rootStyle.overflow = 'hidden';
    rootStyle.scrollBehavior = 'auto';
    rootStyle.touchAction = 'none';
    const keyListener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        handleClose();
      }
    };
    document.addEventListener('keydown', keyListener, true);
    const node = dialogRef.current;
    if (node) {
      window.setTimeout(() => {
        node.focus();
      }, 0);
    }
    return () => {
      style.overflow = originalOverflow;
      style.position = originalPosition;
      style.top = originalTop;
      style.width = originalWidth;
      rootStyle.overflow = originalRootOverflow;
      rootStyle.touchAction = originalRootTouchAction;
      window.scrollTo({ top: scrollY, left: 0, behavior: 'auto' });
      rootStyle.scrollBehavior = originalRootScrollBehavior;
      document.removeEventListener('keydown', keyListener, true);
    };
  }, [handleClose, open]);

  if (!open) return null;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="presentation"
      className={twMerge(
        'fixed inset-0 z-[90] flex bg-slate-900/60 px-4 py-6 backdrop-blur-sm sm:px-6',
        variantWrapper[variant],
      )}
    >
      <button
        type="button"
        aria-hidden="true"
        className="absolute inset-0 cursor-pointer"
        onClick={handleClose}
      />
      <div
        {...contentProps}
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className={twMerge(variantContent[variant], 'relative z-[95] outline-none', className)}
      >
        {(title || description) && (
          <header className="space-y-1 pb-3">
            {title && (
              <h2 id={titleId} className="text-lg font-semibold leading-snug text-slate-900">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="text-sm text-slate-500">
                {description}
              </p>
            )}
          </header>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export default Dialog;
