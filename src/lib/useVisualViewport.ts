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

    const setVars = (height: number, keyboardOverlap: number) => {
      root.style.setProperty('--app-vh', `${height / 100}px`);
      root.style.setProperty('--kb-offset', `${keyboardOverlap}px`);
    };

    const update = () => {
      const defaultHeight = initialHeightRef.current ?? window.innerHeight;
      const layoutHeight = Math.max(window.innerHeight, defaultHeight);
      const vv = window.visualViewport;
      const viewportHeight = vv ? vv.height : window.innerHeight;
      const viewportOffset = vv ? vv.offsetTop : 0;
      let keyboardOverlap = Math.max(
        0,
        layoutHeight - (viewportHeight + viewportOffset),
      );

      if (root.classList.contains('line-inapp')) {
        keyboardOverlap = 0;
      }

      setVars(layoutHeight, keyboardOverlap);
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
    };
  }, []);
};
