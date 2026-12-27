import type { Metadata } from 'next';
import Link from 'next/link';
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
    <main className="mx-auto flex min-h-app max-w-lg flex-col justify-center gap-10 px-6 py-16">
      <div className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {t('Gather Kitchen')}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {t('Admin access')}
        </h1>
        <p className="text-base text-slate-600">
          {t('Enter the private dashboard to manage menus, events, and kitchen operations.')}
        </p>
      </div>
      <LoginForm nextPath={nextPath} />
      <div className="text-sm text-slate-500">
        <Link
          href="/"
          className="font-medium text-slate-700 hover:text-slate-900 hover:underline"
        >
          {t('Back to events')}
        </Link>
      </div>
    </main>
  );
}
