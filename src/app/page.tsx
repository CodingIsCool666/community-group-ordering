export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { fetchOpenEvents, fetchUpcomingEvents } from '@/lib/events';
import { formatTz, formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export default async function HomePage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [openEvents, upcomingEvents] = await Promise.all([
    fetchOpenEvents(),
    fetchUpcomingEvents(4),
  ]);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-12 px-6 py-12">
      <section className="rounded-3xl bg-slate-900 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
          {t('Gather Kitchen group orders')}
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          {t('Simple pickup windows for every team.')}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-200">
          {t(
            "Choose an open window, place your order, and we'll have everything ready when you arrive. No apps to download and no hidden steps. Enjoy quick checkout and clear pickup times.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/menu"
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100"
          >
            {t('Start an order')}
          </Link>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            {t('View schedule')}
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            {t('Admin console')}
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-500">
              {t('Open now')}
            </p>
            <h2 className="text-2xl font-bold text-slate-900">
              {t('Windows accepting orders today')}
            </h2>
          </div>
          <Link
            href="/events"
            className="text-sm font-semibold text-slate-600 hover:text-slate-900 hover:underline"
          >
            {t('Full event calendar')}
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {openEvents.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-8 text-center text-base text-slate-600">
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
                <div className="space-y-2 text-sm text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-700">{t('Order:')}</span>{' '}
                    {formatWindowRange(event.start_at, event.end_at)}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">{t('Pickup:')}</span>{' '}
                    {formatWindowRange(event.pickup_start, event.pickup_end)}
                  </p>
                  {event.pickup_location && (
                    <p>
                      <span className="font-semibold text-slate-700">{t('Location:')}</span>{' '}
                      {event.pickup_location}
                    </p>
                  )}
                </div>
              </div>
              <Link
                href="/menu"
                className="inline-flex w-full items-center justify-center rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {t('Build this order')}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">{t('Upcoming pickup windows')}</h2>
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
                {formatTz(event.start_at, 'eeee, MMM d')}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">{event.name}</h3>
              <div className="mt-3 space-y-2 text-sm text-slate-600">
                <p>
                  <span className="font-semibold text-slate-700">{t('Order:')}</span>{' '}
                  {formatWindowRange(event.start_at, event.end_at)}
                </p>
                <p>
                  <span className="font-semibold text-slate-700">{t('Pickup:')}</span>{' '}
                  {formatWindowRange(event.pickup_start, event.pickup_end)}
                </p>
                {event.pickup_location && (
                  <p>
                    <span className="font-semibold text-slate-700">{t('Location:')}</span>{' '}
                    {event.pickup_location}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">{t('How group ordering works')}</h2>
        <div className="mt-4 grid gap-4 text-sm text-slate-700 sm:grid-cols-3">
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
    </main>
  );
}
