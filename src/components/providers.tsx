'use client';

import { PropsWithChildren } from 'react';
import { Toaster } from 'sonner';
import { LanguageProvider } from './language-provider';
import type { Locale } from '@/lib/i18n';

type ProvidersProps = PropsWithChildren<{
  initialLocale: Locale;
}>;

export default function Providers({ children, initialLocale }: ProvidersProps) {
  return (
    <LanguageProvider initialLocale={initialLocale}>
      {children}
      <Toaster position="top-center" richColors theme="light" />
    </LanguageProvider>
  );
}
