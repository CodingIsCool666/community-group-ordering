'use client';

import { useEffect, useRef } from 'react';

export const useVisualViewport = () => {
  const initialHeightRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (initialHeightRef.current === null) {
      initialHeightRef.current = window.innerHeight;
    }
    const root = document.documentElement;

    const isEditableElement = (el: Element | null) => {
      if (!el) return false;
      if (el instanceof HTMLInputElement) return !el.readOnly && !el.disabled;
      if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
      if (el instanceof HTMLSelectElement) return !el.disabled;
      if (el instanceof HTMLElement) return el.isContentEditable;
      return false;
    };

    const setVars = (
      height: number,
      keyboardOverlap: number,
      keyboardOpen: boolean,
    ) => {
      root.style.setProperty('--app-vh', `${height / 100}px`);
      root.style.setProperty('--kb-offset', `${keyboardOverlap}px`);
      if (keyboardOpen) {
        root.dataset.kbOpen = 'true';
      } else {
        root.removeAttribute('data-kb-open');
      }
    };

    const update = () => {
      const defaultHeight = initialHeightRef.current ?? window.innerHeight;
      const layoutHeight = Math.max(window.innerHeight, defaultHeight);
      const vv = window.visualViewport;
      const viewportHeight = vv ? vv.height : window.innerHeight;
      const viewportOffset = vv ? vv.offsetTop : 0;
      const keyboardOverlap = Math.max(
        0,
        layoutHeight - (viewportHeight + viewportOffset),
      );

      const keyboardOpen =
        keyboardOverlap > 0 && isEditableElement(document.activeElement);
      setVars(layoutHeight, keyboardOverlap, keyboardOpen);
    };

    update();

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
    } else {
      window.addEventListener('resize', update);
      window.addEventListener('orientationchange', update);
    }

    return () => {
      if (vv) {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      } else {
        window.removeEventListener('resize', update);
        window.removeEventListener('orientationchange', update);
      }
      root.style.removeProperty('--app-vh');
      root.style.removeProperty('--kb-offset');
      root.removeAttribute('data-kb-open');
    };
  }, []);
};
