'use client';

import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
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

const focusableSelectors = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

const variantPosition: Record<DialogVariant, string> = {
  center:
    'left-1/2 top-16 -translate-x-1/2 md:top-1/2 md:-translate-y-1/2',
  bottom:
    'inset-x-0 bottom-0 md:bottom-auto md:top-12 md:left-1/2 md:-translate-x-1/2',
  sidebar: 'inset-y-0 right-0',
};

const variantContent: Record<DialogVariant, string> = {
  center:
    'w-full max-w-xl overflow-y-auto rounded-[var(--radius)] bg-white px-5 py-5 shadow-[var(--shadow-pop)] sm:px-6 sm:py-6 max-h-[calc(100dvh-4rem)]',
  bottom:
    'w-full max-w-screen-sm overflow-y-auto rounded-t-[var(--radius)] bg-white px-5 pt-4 shadow-[var(--shadow-pop)] md:rounded-[var(--radius)] md:px-6 md:pt-6 md:max-h-[calc(100dvh-6rem)]',
  sidebar:
    'h-[100dvh] w-full max-w-md overflow-y-auto rounded-none bg-white px-6 py-6 shadow-[var(--shadow-pop)] md:rounded-l-[var(--radius)]',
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
  useKeyboardInset('--kb', open);

  const portalId = useId();
  const titleId = `${portalId}-title`;
  const descriptionId = `${portalId}-description`;
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement;
    const root = document.documentElement;
    const body = document.body;
    const previousOverflow = root.style.overflow;
    const previousScrollBehavior = root.style.scrollBehavior;
    const previousTouchAction = root.style.touchAction;
    const previousOverscrollBehavior = root.style.overscrollBehaviorY;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyPosition = body.style.position;
    const previousBodyTop = body.style.top;
    const previousBodyLeft = body.style.left;
    const previousBodyRight = body.style.right;
    const previousBodyWidth = body.style.width;
    const previousBodyTouchAction = body.style.touchAction;
    const scrollY = window.scrollY;
    root.style.overflow = 'hidden';
    root.style.scrollBehavior = 'auto';
    root.style.touchAction = 'manipulation';
    root.style.overscrollBehaviorY = 'contain';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.touchAction = 'none';
    const keyListener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        handleClose();
      }
    };
    document.addEventListener('keydown', keyListener, true);
    const node = dialogRef.current;
    if (node) {
      window.requestAnimationFrame(() => {
        node.focus({ preventScroll: true });
      });
    }
    return () => {
      root.style.overflow = previousOverflow;
      root.style.touchAction = previousTouchAction;
      root.style.overscrollBehaviorY = previousOverscrollBehavior;
      body.style.overflow = previousBodyOverflow;
      body.style.position = previousBodyPosition;
      body.style.top = previousBodyTop;
      body.style.left = previousBodyLeft;
      body.style.right = previousBodyRight;
      body.style.width = previousBodyWidth;
      body.style.touchAction = previousBodyTouchAction;
      window.scrollTo({ top: scrollY, left: 0, behavior: 'auto' });
      root.style.scrollBehavior = previousScrollBehavior;
      previouslyFocused.current?.focus?.();
      document.removeEventListener('keydown', keyListener, true);
    };
  }, [handleClose, open]);

  const handleBackdropPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) {
        handleClose();
      }
    },
    [handleClose],
  );

  const handlePanelPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
  }, []);

  const handlePanelKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    const node = dialogRef.current;
    if (!node) return;
    const focusable = node.querySelectorAll<HTMLElement>(focusableSelectors);
    if (focusable.length === 0) {
      event.preventDefault();
      node.focus({ preventScroll: true });
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement;
    if (event.shiftKey) {
      if (!active || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (!active || active === last) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  const panelId = variant === 'bottom' ? 'mobile-panel' : undefined;

  if (!open) return null;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[90]">
      <div
        role="presentation"
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-200 pointer-events-auto"
        onPointerDown={handleBackdropPointerDown}
      />
      <div
        {...contentProps}
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        id={panelId}
        className={twMerge(
          'pointer-events-auto outline-none focus-visible:outline-none fixed z-[95] transition-transform duration-200 ease-out',
          variantPosition[variant],
          variantContent[variant],
          variant === 'bottom'
            ? 'pb-[calc(env(safe-area-inset-bottom)+var(--kb,0px))]'
            : '',
          className,
        )}
        onPointerDown={handlePanelPointerDown}
        onKeyDown={handlePanelKeyDown}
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
