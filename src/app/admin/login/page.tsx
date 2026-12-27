import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import LoginForm from './login-form';
import { isAdminSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'Admin Login | Gather Kitchen',
};

type Props = {
  searchParams: Promise<{ next?: string }>;
};

export default async function AdminLoginPage({ searchParams }: Props) {
  if (await isAdminSession()) {
    redirect('/admin');
  }

  const [params, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const t = createTranslator(locale);

  const nextPath =
    params?.next && params.next.startsWith('/') ? params.next : '/admin';

  return (
    <main className="mx-auto flex w-full max-w-[29rem] flex-col items-center gap-3 px-4 py-8 sm:py-20">
      <section className="card w-full space-y-6 p-5 sm:p-8">
        <div className="space-y-2">
          <span className="mb-5 grid size-14 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary)]">
            <LockKeyhole size={26} aria-hidden />
          </span>
          <h1 className="text-3xl font-bold tracking-tight">{t('Admin access')}</h1>
          <p className="text-base text-slate-600">
            {t('Enter the private dashboard to manage menus, events, and kitchen operations.')}
          </p>
        </div>
        <LoginForm nextPath={nextPath} />
      </section>
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[var(--primary)]">
        <ArrowLeft size={16} aria-hidden />
        {t('Back to home')}
      </Link>
    </main>
  );
}
