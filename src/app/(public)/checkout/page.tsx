export const revalidate = 5;

import Link from 'next/link';
import { ChevronLeft, Clock3, MapPin } from 'lucide-react';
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
import { fetchItemAvailabilityForEvent } from '@/lib/item-availability-service';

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
  if (!event && !requestedEventId) {
    event = await fetchOpenEventOrNullCached();
  }

  if (!event) {
    const upcoming = await fetchUpcomingEventsCached(3);
    return (
      <main className="page-shell space-y-8 py-8">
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
  let initialAvailability: Record<string, number | null> | null = null;
  try {
    initialAvailability = await fetchItemAvailabilityForEvent(event.id);
  } catch (error) {
    console.error('[checkout] Unable to load item availability.', error);
  }

  return (
    <main className="page-shell space-y-6 pt-4 pb-8 sm:pt-8 lg:pb-12">
      <header className="space-y-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/menu?event=${encodeURIComponent(event.id)}`}
            aria-label={t('Back to menu')}
            className="glass grid size-11 shrink-0 place-items-center rounded-full hover:bg-white"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </Link>
          <h1 className="display-type text-3xl sm:text-4xl">{t('Checkout')}</h1>
        </div>
        <div className="space-y-2 text-[.9375rem] text-slate-700 sm:pl-14">
          <p className="text-lg font-semibold text-slate-900">{event.name}</p>
          <p className="flex items-start gap-2">
            <Clock3 size={17} className="mt-1 shrink-0" aria-hidden="true" />
            {t('Pickup window: {{window}}', { window: formatWindowRange(event.pickup_start, event.pickup_end, locale) })}
          </p>
          {event.pickup_location && (
            <p className="flex items-start gap-2">
              <MapPin size={17} className="mt-1 shrink-0" aria-hidden="true" />
              {event.pickup_location}
            </p>
          )}
        </div>
      </header>
      <div>
        <CheckoutClient
          key={event.id}
          menu={activeMenu}
          eventId={event.id}
          initialAvailability={initialAvailability}
          eventName={event.name}
          eventPickupWindow={formatWindowRange(event.pickup_start, event.pickup_end, locale)}
          eventPickupStart={event.pickup_start}
          eventPickupEnd={event.pickup_end}
        />
      </div>
    </main>
  );
}
