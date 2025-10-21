'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type PointerEvent,
  type KeyboardEvent,
  type FocusEvent,
} from 'react';
import { buttonClasses, type ButtonVariant, type ButtonSize } from './button-classes';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const RELEASE_DELAY_MS = 120;
const TOUCH_CLICK_DELAY_MS = 320;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      className,
      type = 'button',
      onPointerDown,
      onPointerUp,
      onPointerLeave,
      onPointerCancel,
      onKeyDown,
      onKeyUp,
      onBlur,
      onClick,
      disabled,
      children,
      ...rest
    },
    ref,
  ) => {
    const [isPressed, setIsPressed] = useState(false);
    const releaseTimeoutRef = useRef<number | null>(null);
    const clickFallbackTimeoutRef = useRef<number | null>(null);
    const pointerTypeRef = useRef<string | null>(null);
    const clickTriggeredRef = useRef(false);

    const clearReleaseTimeout = useCallback(() => {
      if (releaseTimeoutRef.current !== null) {
        window.clearTimeout(releaseTimeoutRef.current);
        releaseTimeoutRef.current = null;
      }
    }, []);

    const clearClickFallback = useCallback(() => {
      if (clickFallbackTimeoutRef.current !== null) {
        window.clearTimeout(clickFallbackTimeoutRef.current);
        clickFallbackTimeoutRef.current = null;
      }
    }, []);

    const startPress = useCallback(() => {
      clearReleaseTimeout();
      clearClickFallback();
      setIsPressed(true);
    }, [clearClickFallback, clearReleaseTimeout]);

    const scheduleRelease = useCallback(() => {
      clearReleaseTimeout();
      releaseTimeoutRef.current = window.setTimeout(() => {
        setIsPressed(false);
        releaseTimeoutRef.current = null;
      }, RELEASE_DELAY_MS);
    }, [clearReleaseTimeout]);

    useEffect(
      () => () => {
        clearReleaseTimeout();
        clearClickFallback();
      },
      [clearClickFallback, clearReleaseTimeout],
    );

    const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(event);
      if (event.defaultPrevented) return;
      if (disabled || event.currentTarget.disabled) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      pointerTypeRef.current = event.pointerType;
      clickTriggeredRef.current = false;
      startPress();
    };

    const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerUp?.(event);
      const wasDefaultPrevented = event.defaultPrevented;
      if (!wasDefaultPrevented && !disabled && !event.currentTarget.disabled) {
        scheduleRelease();
      }

      const pointerType = pointerTypeRef.current;
      pointerTypeRef.current = null;

      if (
        pointerType &&
        pointerType !== 'mouse' &&
        !wasDefaultPrevented &&
        !disabled &&
        !event.currentTarget.disabled
      ) {
        const target = event.currentTarget;
        clearClickFallback();
        clickFallbackTimeoutRef.current = window.setTimeout(() => {
          clickFallbackTimeoutRef.current = null;
          if (!clickTriggeredRef.current && !target.disabled) {
            target.click();
          }
        }, TOUCH_CLICK_DELAY_MS);
      }
    };

    const handlePointerLeave = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerLeave?.(event);
      clearClickFallback();
      if (event.defaultPrevented) return;
      pointerTypeRef.current = null;
      clickTriggeredRef.current = false;
      clearReleaseTimeout();
      setIsPressed(false);
    };

    const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
      onPointerCancel?.(event);
      pointerTypeRef.current = null;
      clickTriggeredRef.current = false;
      clearClickFallback();
      clearReleaseTimeout();
      setIsPressed(false);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      if (disabled || event.currentTarget.disabled) return;
      if (event.key === ' ' || event.key === 'Enter') {
        startPress();
      }
    };

    const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
      onKeyUp?.(event);
      if (event.defaultPrevented) return;
      if (disabled || event.currentTarget.disabled) return;
      if (event.key === ' ' || event.key === 'Enter') {
        scheduleRelease();
      }
    };

    const handleBlur = (event: FocusEvent<HTMLButtonElement>) => {
      onBlur?.(event);
      pointerTypeRef.current = null;
      clickTriggeredRef.current = false;
      clearClickFallback();
      clearReleaseTimeout();
      setIsPressed(false);
    };

    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
      if (disabled || event.currentTarget.disabled) {
        event.preventDefault();
        return;
      }
      clickTriggeredRef.current = true;
      clearClickFallback();
      onClick?.(event);
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        data-pressed={isPressed ? 'true' : undefined}
        className={buttonClasses({ variant, size, className })}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={handleBlur}
        onClick={handleClick}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';

export default Button;
