import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Geist, Geist_Mono } from 'next/font/google';
import Providers from '@/components/providers';
import LanguageSelector from '@/components/language-selector';
import { RESTAURANT_NAME } from '@/lib/config';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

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
  { href: '/menu', labelKey: 'Menu' },
  { href: '/checkout', labelKey: 'Checkout' },
  { href: '/admin/login', labelKey: 'Admin' },
];

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);

  return (
    <html lang={locale}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-[100dvh] bg-[var(--bg)] text-slate-900 antialiased`}
      >
        <Providers initialLocale={locale}>
          <a href="#main" className="skip-link">
            {t('Skip to main content')}
          </a>
          <div className="flex min-h-[100dvh] flex-col">
            <header className="sticky inset-x-0 top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur safe-top">
              <div className="mx-auto flex max-w-screen-lg items-center justify-between px-4 py-3">
                <Link
                  href="/"
                  className="group flex items-center gap-3 rounded-full px-2 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
                >
                  <span className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold uppercase tracking-[0.18em] text-white transition-transform group-hover:-translate-y-0.5">
                    GK
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                      {t('Group Ordering')}
                    </span>
                    <span className="text-base font-semibold text-slate-900">
                      {RESTAURANT_NAME}
                    </span>
                  </div>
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
                    <details className="relative md:hidden">
                      <summary className="btn btn-ghost h-10 w-10 cursor-pointer rounded-full px-0 text-sm uppercase tracking-[0.18em] text-slate-600">
                        {t('Menu')}
                      </summary>
                      <nav
                        className="absolute right-0 mt-2 min-w-[200px] rounded-[var(--radius)] border border-slate-200 bg-white p-2 shadow-[var(--shadow-soft)]"
                        aria-label={t('Primary')}
                      >
                        {navLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            className="block rounded-[calc(var(--radius)/1.5)] px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {t(link.labelKey)}
                          </Link>
                        ))}
                      </nav>
                    </details>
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
