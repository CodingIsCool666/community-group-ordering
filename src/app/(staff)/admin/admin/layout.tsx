import Link from 'next/link';
import { PropsWithChildren } from 'react';
import { assertAdminSession } from '@/lib/auth';
import { logoutAction } from '@/app/admin/login/actions';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

const navLinks = [
  { href: '/admin', labelKey: 'Dashboard' },
  { href: '/admin/menu', labelKey: 'Menu' },
  { href: '/admin/menu-import', labelKey: 'Menu Import' },
  { href: '/admin/events', labelKey: 'Events' },
  { href: '/kitchen', labelKey: 'Kitchen' },
];

export default async function AdminLayout({ children }: PropsWithChildren) {
  await assertAdminSession();
  const locale = await getRequestLocale();
  const t = createTranslator(locale);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              {t('Gather Kitchen Admin')}
            </p>
            <p className="text-lg font-bold text-slate-900">{t('Operations Console')}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              {t('Sign out')}
            </button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-6xl flex-wrap gap-3 px-6 pb-3">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
            >
              {t(link.labelKey)}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
