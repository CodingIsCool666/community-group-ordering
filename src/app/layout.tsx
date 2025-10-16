import type { Metadata } from 'next';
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
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-slate-50 text-slate-900 antialiased`}
      >
        <Providers initialLocale={locale}>
          <div className="flex min-h-screen flex-col">
            <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
              <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
                <Link href="/" className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-bold uppercase text-white">
                    GK
                  </span>
                  <div className="flex flex-col leading-none">
                    <span className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
                      {t('Group Ordering')}
                    </span>
                    <span className="text-base font-bold text-slate-900">
                      {RESTAURANT_NAME}
                    </span>
                  </div>
                </Link>
                <div className="flex flex-wrap items-center gap-3">
                  <nav className="flex flex-wrap items-center gap-3">
                    {navLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
                      >
                        {t(link.labelKey)}
                      </Link>
                    ))}
                  </nav>
                  <LanguageSelector />
                </div>
              </div>
            </header>
            <main className="flex-1">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
