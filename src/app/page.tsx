export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { fetchOpenEvents, fetchUpcomingEvents } from '@/lib/events';
import { formatTz, formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { buttonClasses } from '@/components/ui';

export default async function HomePage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [openEvents, upcomingEvents] = await Promise.all([
    fetchOpenEvents(),
    fetchUpcomingEvents(4),
  ]);

  return (
    <main className="container mx-auto flex min-h-app max-w-5xl flex-col gap-10 px-4 py-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
      <section className="rounded-3xl bg-slate-900 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-4 md:max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
              {t('Gather Kitchen group orders')}
            </p>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              {t('Simple pickup windows for every team.')}
            </h1>
            <p className="text-lg text-slate-200">
              {t(
                "Choose an open window, place your order, and we'll have everything ready when you arrive. No apps to download and no hidden steps. Enjoy quick checkout and clear pickup times.",
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-500">
              {t('Open now')}
            </p>
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {t('Windows accepting orders today')}
            </h2>
          </div>
          <Link
            href="/events"
            className="text-base font-semibold text-slate-600 hover:text-slate-900 hover:underline sm:self-end"
          >
            {t('Full event calendar')}
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {openEvents.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-8 text-center text-base text-slate-600 whitespace-pre-line">
              {t('No ordering windows are open right now. Check the calendar for the next pickup.')}
            </div>
          )}
          {openEvents.map((event) => (
            <article
              key={event.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-6 shadow-sm"
            >
              <div className="space-y-2">
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                  {t('Open for orders')}
                </span>
                <h3 className="text-xl font-semibold text-slate-900">{event.name}</h3>
                <div className="space-y-2 text-base text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-700">{t('Order window:')}</span>{' '}
                    {formatWindowRange(event.start_at, event.end_at, locale)}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">{t('Pickup window:')}</span>{' '}
                    {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
                  </p>
                  {event.pickup_location && (
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-slate-800 sm:text-lg">
                        {t('Location:')}
                      </span>
                      <span className="inline-flex items-center rounded-md bg-amber-200 px-2.5 py-1 text-sm font-semibold text-amber-900 shadow-sm sm:text-base">
                        {event.pickup_location}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <Link
                href={`/menu?event=${encodeURIComponent(event.id)}`}
                className={buttonClasses({
                  variant: 'primary',
                  size: 'md',
                  className: 'w-full justify-center rounded-full',
                })}
              >
                {t('Build this order')}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {t('Upcoming pickup windows')}
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {upcomingEvents.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-6 text-center text-base text-slate-600">
              {t("We'll publish the next ordering window soon. Check back later today.")}
            </div>
          )}
          {upcomingEvents.map((event) => (
            <article
              key={event.id}
              className="rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">
                {formatTz(event.start_at, 'eeee, MMM d', locale)}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">{event.name}</h3>
              <div className="mt-3 space-y-2 text-base text-slate-600">
                <p>
                  <span className="font-semibold text-slate-700">{t('Order window:')}</span>{' '}
                  {formatWindowRange(event.start_at, event.end_at, locale)}
                </p>
                <p>
                  <span className="font-semibold text-slate-700">{t('Pickup window:')}</span>{' '}
                  {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
                </p>
                {event.pickup_location && (
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-slate-800 sm:text-lg">
                      {t('Location:')}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-amber-200 px-2.5 py-1 text-sm font-semibold text-amber-900 shadow-sm sm:text-base">
                      {event.pickup_location}
                    </span>
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {t('How group ordering works')}
        </h2>
        <div className="mt-5 grid gap-4 text-base text-slate-700 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-lg font-semibold text-slate-900">{t('1. Pick a window')}</p>
            <p className="mt-2">
              {t(
                'Look for an open ordering window above. Each one tells you exactly when orders close and when pickup begins.',
              )}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-lg font-semibold text-slate-900">{t('2. Choose your dishes')}</p>
            <p className="mt-2">
              {t(
                'Add everything you need to the cart, adjust quantities, and include notes so the kitchen can get it right.',
              )}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-lg font-semibold text-slate-900">{t('3. Pick up on time')}</p>
            <p className="mt-2">
              {t(
                "We'll send a confirmation with your pickup details. Arrive during the window and skip the line.",
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white px-5 py-6 text-center shadow-sm sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {t('Search my own order')}
        </h2>
        <p className="mt-3 text-base text-slate-600">
          {t('Look up your order details with the phone number you used at checkout.')}
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/order-search"
            className={buttonClasses({
              variant: 'primary',
              size: 'md',
              className: 'w-full max-w-xs justify-center rounded-full sm:w-auto',
            })}
          >
            {t('Search my own order')}
          </Link>
        </div>
      </section>
    </main>
  );
}
