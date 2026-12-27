import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Home } from 'lucide-react';
import Providers from '@/components/providers';
import LanguageSelector from '@/components/language-selector';
import MobileNav from '@/components/mobile-nav';
import { RESTAURANT_NAME } from '@/lib/config';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { AppViewportGuards } from '@/components/layout/AppViewportGuards';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gather Kitchen | Group Ordering',
  description:
    'Create and manage pickup-friendly group orders with live kitchen updates.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const navLinks = [
  { href: '/events', labelKey: 'Events' },
  { href: '/admin/login', labelKey: 'Admin' },
];

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const mobileNavLinks = navLinks.map((link) => ({
    href: link.href,
    label: t(link.labelKey),
  }));

  return (
    <html lang={locale}>
      <body
        className="app-root min-h-app bg-[var(--bg)] text-slate-900 antialiased"
      >
        <Providers initialLocale={locale}>
          <AppViewportGuards />
          <a href="#main" className="skip-link">
            {t('Skip to main content')}
          </a>
          <div className="app-main flex min-h-app flex-col">
            <header className="sticky inset-x-0 top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur safe-top">
              <div className="mx-auto flex max-w-screen-lg items-center justify-between px-4 py-3">
                <Link
                  href="/"
                  className="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
                  aria-label={t('Home')}
                >
                  <Home className="h-4 w-4 text-slate-600 transition group-hover:-translate-y-0.5" />
                  <span className="tracking-[0.18em] uppercase">{t('Home')}</span>
                </Link>
                <div className="flex items-center gap-3">
                  <nav className="hidden items-center gap-2 md:flex" aria-label={t('Primary')}>
                    {navLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="btn btn-ghost h-10 rounded-full px-3 text-xs"
                      >
                        {t(link.labelKey)}
                      </Link>
                    ))}
                  </nav>
                  <div className="flex items-center gap-2">
                    <LanguageSelector />
                    <MobileNav
                      links={mobileNavLinks}
                      buttonLabel={t('Menu')}
                      navLabel={t('Primary')}
                    />
                  </div>
                </div>
              </div>
            </header>
            <main id="main" className="flex-1 pb-12">
              {children}
            </main>
            <footer className="border-t border-slate-200 bg-white/80 safe-bottom">
              <div className="mx-auto flex max-w-screen-lg flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-semibold text-slate-600">
                  © {new Date().getFullYear()} {RESTAURANT_NAME}
                </p>
                <p className="text-xs uppercase tracking-[0.2em]">
                  {t('Pickup-friendly group dining, designed for teams.')}
                </p>
              </div>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
