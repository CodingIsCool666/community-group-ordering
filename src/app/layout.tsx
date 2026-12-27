import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import localFont from 'next/font/local';
import { CalendarDays, UserRound, Search } from 'lucide-react';
import Providers from '@/components/providers';
import LanguageSelector from '@/components/language-selector';
import MobileNav from '@/components/mobile-nav';
import { RESTAURANT_NAME } from '@/lib/config';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { AppViewportGuards } from '@/components/layout/AppViewportGuards';
import './globals.css';

const dmSans = localFont({
  src: [
    { path: './fonts/dm-sans-400.woff2', weight: '400' },
    { path: './fonts/dm-sans-500.woff2', weight: '500' },
    { path: './fonts/dm-sans-600.woff2', weight: '600' },
    { path: './fonts/dm-sans-700.woff2', weight: '700' },
  ],
  variable: '--dm-sans',
});

const fraunces = localFont({
  src: [
    { path: './fonts/fraunces.woff2', weight: '600', style: 'normal' },
    { path: './fonts/fraunces-italic.woff2', weight: '600', style: 'italic' },
  ],
  variable: '--fraunces',
  adjustFontFallback: false,
});

const notoHeadings = localFont({
  src: './fonts/noto-serif-tc-headings.woff2',
  weight: '800',
  variable: '--noto-headings',
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.kitchen.example'),
  title: 'Gather Kitchen | Group Ordering',
  description:
    'Create and manage pickup-friendly group orders with live kitchen updates.',
  openGraph: {
    type: 'website',
    title: 'Gather Kitchen | Group Ordering',
    description:
      'Create and manage pickup-friendly group orders with live kitchen updates.',
    siteName: 'Gather Kitchen',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const navLinks = [
  { href: '/events', labelKey: 'Events', icon: CalendarDays },
  { href: '/order-search', labelKey: 'Search my own order', icon: Search },
  { href: '/admin/login', labelKey: 'Admin', icon: UserRound },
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
    <html lang={locale} className={`${dmSans.variable} ${fraunces.variable} ${notoHeadings.variable}`} data-scroll-behavior="smooth">
      {/* Extensions such as Grammarly add attributes to body before hydration. */}
      <body
        suppressHydrationWarning
        className="app-root min-h-app bg-[var(--bg)] text-slate-900 antialiased"
      >
        <Providers initialLocale={locale}>
          <AppViewportGuards />
          <a href="#main" className="skip-link">
            {t('Skip to main content')}
          </a>
          <div className="app-main flex min-h-app flex-col">
            <header className="site-header safe-top">
              <div className="page-shell flex h-full items-center justify-between gap-2">
                <Link href="/" aria-label={t('Home')} className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl sm:gap-2.5">
                  <svg aria-hidden="true" viewBox="0 0 48 42" className="h-10 w-9 shrink-0 sm:w-11 text-[var(--primary)]">
                    <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
                      <path d="M3 31Q7 23 11 21Q12 16 17 16Q20 12 24 14Q29 12 32 16Q37 16 38 22Q42 24 45 31C40 40 9 41 3 31Z" />
                      <path d="M11 21q4 0 7 7m-1-12q5 2 6 9m1-11q5 2 5 9m3-7q4 5 3 9M18 10c-4-3 3-5 0-8m8 7c-4-3 3-5 0-8m8 10c-3-3 3-5 0-8" />
                    </g>
                  </svg>
                  <span className="display-type text-[clamp(.9375rem,4.6vw,1.4rem)]">
                    {t('Gather Kitchen')}
                  </span>
                </Link>
                <div className="flex shrink-0 items-center gap-3">
                  <nav className="hidden items-center min-[52.5rem]:flex" aria-label={t('Primary')}>
                    {navLinks.map(({ href, labelKey, icon: Icon }) => (
                      <Link key={href} href={href} className="site-link">
                        <Icon size={17} aria-hidden="true" /> {t(labelKey)}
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
            <div id="main" className="flex-1">
              {children}
            </div>
            <footer className="safe-bottom text-sm text-slate-500">
              <div className="page-shell flex flex-wrap items-center justify-between gap-2 py-6">
                <p>© {new Date().getFullYear()} {RESTAURANT_NAME}</p>
                <Link href="/order-search" className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline">
                  <Search size={16} aria-hidden="true" /> {t('Search my own order')}
                </Link>
              </div>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
