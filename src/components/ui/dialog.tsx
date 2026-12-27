'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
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
  /** Opt-in entrance/exit motion; existing dialogs keep their immediate lifecycle. */
  animate?: boolean;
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
    'inset-x-0 bottom-0 mx-auto md:bottom-auto md:top-1/2 md:-translate-y-1/2',
  sidebar: 'inset-y-0 right-0',
};

const variantContent: Record<DialogVariant, string> = {
  center:
    'w-full max-w-xl overflow-y-auto rounded-[var(--radius)] bg-white px-5 py-5 shadow-[var(--shadow-pop)] sm:px-6 sm:py-6 max-h-[calc(var(--app-vh)*100-4rem)]',
  bottom:
    'w-full max-w-xl overflow-y-auto rounded-t-[var(--radius)] bg-white px-5 pt-4 shadow-[var(--shadow-pop)] max-h-[calc(var(--app-vh)*100-3.5rem)] md:rounded-[var(--radius)] md:px-6 md:pt-6 md:max-h-[calc(var(--app-vh)*100-6rem)]',
  sidebar:
    'h-[calc(var(--app-vh)*100)] w-full max-w-md overflow-y-auto rounded-none bg-white px-6 py-6 shadow-[var(--shadow-pop)] md:rounded-l-[var(--radius)]',
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  variant = 'center',
  className,
  contentProps,
  animate = false,
  children,
}: DialogProps) {
  const portalId = useId();
  const titleId = `${portalId}-title`;
  const descriptionId = `${portalId}-description`;
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [retained, setRetained] = useState(open);
  const present = open || (animate && retained);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setRetained(true);
      return;
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reducedMotion) {
      setRetained(false);
      return;
    }
    // Retain the overlay, scroll lock, and focus trap through its exit animation.
    const timer = window.setTimeout(() => setRetained(false), 180);
    return () => window.clearTimeout(timer);
  }, [open, animate]);

  const handleClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!present) return;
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
    const scrollY = window.scrollY;
    const pagePath = window.location.pathname;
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
    const keyListener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        handleClose();
      }
    };
    document.addEventListener('keydown', keyListener, true);
    const node = dialogRef.current;
    const focusFrame = window.requestAnimationFrame(() => node?.focus({ preventScroll: true }));
    return () => {
      window.cancelAnimationFrame(focusFrame);
      root.style.overflow = previousOverflow;
      root.style.touchAction = previousTouchAction;
      root.style.overscrollBehaviorY = previousOverscrollBehavior;
      body.style.overflow = previousBodyOverflow;
      body.style.position = previousBodyPosition;
      body.style.top = previousBodyTop;
      body.style.left = previousBodyLeft;
      body.style.right = previousBodyRight;
      body.style.width = previousBodyWidth;
      // A closing cart can unmount after navigation. Keep the new page at its own position.
      if (window.location.pathname === pagePath) {
        window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
        previouslyFocused.current?.focus?.({ preventScroll: true });
      }
      root.style.scrollBehavior = previousScrollBehavior;
      document.removeEventListener('keydown', keyListener, true);
    };
  }, [handleClose, present]);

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
      if (!active || active === node || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (!active || active === last) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  if (!present) return null;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[90]">
      <div
        role="presentation"
        aria-hidden="true"
        data-state={open ? 'open' : 'closed'}
        className={twMerge('fixed inset-0 bg-slate-900/45 backdrop-blur-[6px] pointer-events-auto', animate && 'dialog-motion-backdrop')}
        onPointerDown={handleBackdropPointerDown}
      />
      <div
        {...contentProps}
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        data-state={open ? 'open' : 'closed'}
        data-variant={variant}
        inert={!open ? true : undefined}
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className={twMerge(
          'pointer-events-auto outline-none focus-visible:outline-none fixed z-[95]',
          !animate && 'transition-transform duration-200 ease-out',
          animate && 'dialog-motion-panel',
          variantPosition[variant],
          variantContent[variant],
          variant === 'bottom'
            ? 'pb-[calc(env(safe-area-inset-bottom)+var(--kb-offset,0px))]'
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
