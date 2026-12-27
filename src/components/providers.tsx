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
      <Toaster
        position="top-center"
        richColors
        theme="light"
        expand
        offset={24}
        toastOptions={{
          className:
            'safe-top rounded-[var(--radius)] border border-slate-200 bg-white/95 px-4 py-3 shadow-[var(--shadow-soft)] backdrop-blur',
          classNames: {
            title: 'text-sm font-semibold text-slate-900',
            description: 'text-xs text-slate-600',
            actionButton: 'btn btn-primary h-10 px-4 text-xs',
            cancelButton: 'btn btn-ghost h-10 px-4 text-xs',
            closeButton:
              'rounded-full border border-transparent bg-transparent text-slate-500 hover:text-slate-900 focus-visible:outline-[var(--ring)]',
          },
        }}
      />
    </LanguageProvider>
  );
}
