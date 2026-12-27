'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type StickyFooterPortalProps = {
  children: React.ReactNode;
};

export function StickyFooterPortal({ children }: StickyFooterPortalProps) {
  const [node, setNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    setNode(mount);
    return () => {
      document.body.removeChild(mount);
    };
  }, []);

  // Measure after the portal mounts, including changes in text size or orientation.
  useLayoutEffect(() => {
    const bar = node?.firstElementChild;
    if (!bar) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--footer-h', `${bar.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--footer-h');
    };
  }, [node]);

  if (!node) return null;
  return createPortal(children, node);
}
