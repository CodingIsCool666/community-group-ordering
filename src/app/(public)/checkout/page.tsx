export const revalidate = 5;

import Link from 'next/link';
import {
  fetchOpenEventOrNullCached,
  fetchUpcomingEventsCached,
  fetchEventById,
} from '@/lib/events';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';
import { CheckoutClient } from '@/components/checkout/checkout-client';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { buttonClasses } from '@/components/ui';

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const params = await searchParams;
  const requestedEventId = params?.event?.trim();
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const menuPromise = fetchMenuCached();
  const candidatePromise = requestedEventId
    ? fetchEventById(requestedEventId)
    : fetchOpenEventOrNullCached();

  const [menu, candidate] = await Promise.all([menuPromise, candidatePromise]);

  let event = candidate && candidate.status === 'OPEN' ? candidate : null;
  if (!event) {
    event = await fetchOpenEventOrNullCached();
  }

  if (!event) {
    const upcoming = await fetchUpcomingEventsCached(3);
    return (
      <main className="container mx-auto flex w-full max-w-screen-lg flex-col gap-8 px-4 pb-24 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
        <section className="card border border-dashed border-slate-300 bg-white text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Checkout closed')}
          </p>
          <h1 className="mt-3 text-2xl font-semibold text-slate-900 sm:text-3xl">
            {t('No active ordering window')}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            {t(
              "We'll open checkout as soon as the next pickup window goes live. Browse upcoming events to plan ahead.",
            )}
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row">
            <Link
              href="/events"
              className={buttonClasses({
                variant: 'primary',
                size: 'md',
                className: 'w-full max-w-xs justify-center rounded-full sm:w-auto',
              })}
            >
              {t('View events')}
            </Link>
          </div>
        </section>
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Upcoming windows')}
          </h2>
          {upcoming.length === 0 ? (
            <div className="card border border-dashed border-slate-200 text-base text-slate-500">
              {t('New pickup windows will be posted soon. Check back later today.')}
            </div>
          ) : (
            <div className="space-y-3">
              {upcoming.map((entry) => (
                <div
                  key={entry.id}
                  className="card border border-slate-200 bg-white px-5 py-4 text-base text-slate-600 shadow-sm"
                >
                  <p className="font-semibold text-slate-900">{entry.name}</p>
                  <p className="mt-1">
                    {t('Order window')}{' '}
                    <span className="font-semibold text-slate-900">
                      {formatWindowRange(entry.start_at, entry.end_at, locale)}
                    </span>
                  </p>
                  <p className="mt-1">
                    {t('Pickup window')}{' '}
                    <span className="font-semibold text-slate-900">
                      {formatWindowRange(entry.pickup_start, entry.pickup_end, locale)}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    );
  }

  const activeMenu = getActiveMenu(menu);

  return (
    <main className="container mx-auto flex w-full max-w-screen-lg flex-col gap-8 px-4 pb-[calc(var(--footer-h,64px)+env(safe-area-inset-bottom))] pt-12 pt-[env(safe-area-inset-top)] sm:px-6 lg:px-8 lg:pb-12">
      <section className="card border border-slate-200 bg-white">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
          {t('Pickup window')}
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900 sm:text-3xl">
          {event.name}
        </h1>
        <p className="mt-3 text-base text-slate-600">
          {t('Pickup')}{' '}
          <span className="font-semibold text-slate-900">
            {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
          </span>
        </p>
        {event.pickup_location && (
          <p className="mt-1 text-base text-slate-600">
            {t('Location')}{' '}
            <span className="font-semibold text-slate-900">
              {event.pickup_location}
            </span>
          </p>
        )}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/menu?event=${encodeURIComponent(event.id)}`}
          className={buttonClasses({
            variant: 'ghost',
            size: 'md',
            className:
              'w-full justify-center rounded-full border-slate-300 bg-white text-slate-700 hover:border-slate-400 sm:w-auto',
          })}
        >
          {t('Back to menu')}
        </Link>
      </div>
      <div className="mx-auto w-full max-w-screen-lg">
        <CheckoutClient
          menu={activeMenu}
          eventId={event.id}
          eventName={event.name}
          eventPickupWindow={formatWindowRange(event.pickup_start, event.pickup_end, locale)}
          eventPickupStart={event.pickup_start}
          eventPickupEnd={event.pickup_end}
        />
      </div>
    </main>
  );
}
