export const revalidate = 10;

import Link from 'next/link';
import { MenuClient } from '@/components/menu/menu-client';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';
import { fetchOpenEventOrNullCached } from '@/lib/events';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { buttonClasses } from '@/components/ui';

export default async function MenuPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [menu, event] = await Promise.all([fetchMenuCached(), fetchOpenEventOrNullCached()]);
  const activeMenu = getActiveMenu(menu);

  return (
    <main className="container mx-auto flex w-full max-w-screen-lg flex-col gap-8 px-4 pb-32 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
      <header className="space-y-8">
        <section className="card bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-[var(--shadow-pop)]">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">
            {t('Gather Kitchen')}
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-snug sm:text-4xl">
            {t('Build your group order in three quick steps')}
          </h1>
          <ol className="mt-6 space-y-4 text-base leading-relaxed text-white/85 sm:text-lg">
            <li>
              <span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white">
                1
              </span>
              {t('Select dishes and quantities for this pickup window.')}
            </li>
            <li>
              <span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white">
                2
              </span>
              {t('Customize modifiers so every guest gets what they need.')}
            </li>
            <li>
              <span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white">
                3
              </span>
              {t("Checkout before the window closes and we'll lock in your pickup time.")}
            </li>
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/checkout"
              className={buttonClasses({
                variant: 'inverse',
                size: 'md',
                className: 'w-full justify-center rounded-full px-5 text-base sm:w-auto',
              })}
            >
              {t('Review cart')}
            </Link>
            <Link
              href="/events"
              className={buttonClasses({
                variant: 'ghost',
                size: 'md',
                className:
                  'w-full justify-center rounded-full border-white/30 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 sm:w-auto',
              })}
            >
              {t('Upcoming windows')}
            </Link>
          </div>
        </section>

        {event ? (
          <section className="card border border-emerald-200 bg-emerald-50/60 text-slate-800">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
                  {t('Ordering window')}
                </p>
                <p className="text-xl font-semibold text-slate-900">
                  {formatWindowRange(event.start_at, event.end_at, locale)}
                </p>
                <p className="text-base text-slate-600">
                  {t('Pickup window')}{' '}
                  <span className="font-semibold text-slate-900">
                    {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
                  </span>
                </p>
                {event.pickup_location && (
                  <p className="text-base text-slate-600">
                    {t('Pickup location')}{' '}
                    <span className="font-semibold text-slate-900">
                      {event.pickup_location}
                    </span>
                  </p>
                )}
              </div>
              <div className="rounded-[calc(var(--radius)/1.5)] border border-emerald-200 bg-white px-4 py-4 text-base text-slate-600 shadow-sm">
                <p className="font-semibold text-slate-800">
                  {t('Orders lock when the window closes.')}
                </p>
                <p className="mt-2 leading-relaxed">
                  {t('Need to coordinate with the team? Share this menu link and add items together.')}
                </p>
              </div>
            </div>
          </section>
        ) : (
          <section className="card border border-dashed border-orange-200 bg-orange-50 text-orange-700">
            <p className="text-base font-semibold text-orange-800">
              {t('Ordering is currently closed.')}
            </p>
            <p className="mt-3 text-base leading-relaxed">
              {t('Check the')}{' '}
              <Link href="/events" className="font-semibold underline">
                {t('upcoming events calendar')}
              </Link>{' '}
              {t('to plan your next pickup window.')}
            </p>
          </section>
        )}
      </header>

      <section className="mt-6">
        {activeMenu.length ? (
          <div className="mx-auto w-full max-w-screen-lg">
            <MenuClient menu={activeMenu} orderingEnabled={Boolean(event)} />
          </div>
        ) : (
          <div className="card border border-dashed border-slate-200 text-center text-base text-slate-500">
            {t('Menu coming soon.')}
          </div>
        )}
      </section>
    </main>
  );
}
