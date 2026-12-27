'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useVisualViewport } from '@/lib/useVisualViewport';

type StickyFooterPortalProps = {
  children: React.ReactNode;
};

export function StickyFooterPortal({ children }: StickyFooterPortalProps) {
  useVisualViewport();
  const [node, setNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    setNode(mount);
    return () => {
      document.body.removeChild(mount);
    };
  }, []);

  if (!node) return null;
  return createPortal(children, node);
}
