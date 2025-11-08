'use client';

import { useEffect } from 'react';

export const useInAppGuards = () => {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const ua = navigator.userAgent || '';
    const isLine = /Line\//i.test(ua);

    if (isLine) {
      root.classList.add('inapp');
      root.classList.add('line-inapp');
    }
    root.classList.add('no-transform-parent');

    return () => {
      if (isLine) {
        root.classList.remove('inapp');
        root.classList.remove('line-inapp');
      }
      root.classList.remove('no-transform-parent');
    };
  }, []);
};
