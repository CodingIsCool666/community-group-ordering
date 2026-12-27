'use client';

import { useInAppGuards } from '@/lib/useInAppGuards';
import { useVisualViewport } from '@/lib/useVisualViewport';

export const AppViewportGuards = () => {
  useInAppGuards();
  useVisualViewport();
  return null;
};
