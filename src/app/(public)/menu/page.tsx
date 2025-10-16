import Link from 'next/link';
import { MenuClient } from '@/components/menu/menu-client';
import { fetchMenu, getActiveMenu } from '@/lib/menu';
import { fetchOpenEventOrNull } from '@/lib/events';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export default async function MenuPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [menu, event] = await Promise.all([fetchMenu(), fetchOpenEventOrNull()]);
  const activeMenu = getActiveMenu(menu);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-10 pb-16">
      <section className="rounded-3xl bg-slate-900 px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">
          {t('Gather Kitchen')}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          {t('Build your group order in three easy steps')}
        </h1>
        <ol className="mt-6 grid gap-3 text-sm sm:text-base">
          <li>
            <span className="font-semibold text-white/90">1.</span>{' '}
            {t('Pick the dishes you need for this pickup window.')}
          </li>
          <li>
            <span className="font-semibold text-white/90">2.</span>{' '}
            {t('Review quantities and add any notes for the kitchen.')}
          </li>
          <li>
            <span className="font-semibold text-white/90">3.</span>{' '}
            {t("Checkout before the window closes and we'll confirm your pickup time.")}
          </li>
        </ol>
      </section>

      {event ? (
        <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm sm:flex sm:items-start sm:justify-between sm:gap-8">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
              {t('Ordering window')}
            </p>
            <p className="text-lg font-semibold text-slate-900">
              {formatWindowRange(event.start_at, event.end_at)}
            </p>
            <p className="text-sm text-slate-600">
              {t('Pickup window:')}{' '}
              <span className="font-medium text-slate-800">
                {formatWindowRange(event.pickup_start, event.pickup_end)}
              </span>
            </p>
            {event.pickup_location && (
              <p className="text-sm text-slate-600">
                {t('Pickup location:')}{' '}
                <span className="font-medium text-slate-800">{event.pickup_location}</span>
              </p>
            )}
          </div>
          <div className="mt-4 space-y-2 text-sm text-slate-600 sm:mt-0 sm:max-w-xs">
            <p className="font-medium text-slate-700">{t('Need a reminder?')}</p>
            <p>
              {t('You can always review upcoming ordering times on the')}{' '}
              <Link href="/events" className="font-semibold text-slate-900 underline">
                {t('events calendar')}
              </Link>
              .
            </p>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-dashed border-orange-200 bg-orange-50 px-6 py-6 text-center text-sm text-orange-700">
          <p className="text-base font-semibold text-orange-800">
            {t('Ordering is currently closed.')}
          </p>
          <p className="mt-2">
            {t('Check the')}{' '}
            <Link href="/events" className="font-semibold underline">
              {t('upcoming events calendar')}
            </Link>{' '}
            {t('to see the next pickup window.')}
          </p>
        </section>
      )}

      {activeMenu.length ? (
        <MenuClient menu={activeMenu} orderingEnabled={Boolean(event)} />
      ) : (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-500">
          {t('Menu coming soon.')}
        </div>
      )}
    </main>
  );
}
