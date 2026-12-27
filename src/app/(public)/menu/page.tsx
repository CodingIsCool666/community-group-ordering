export const revalidate = 10;

import Link from 'next/link';
import { MenuClient } from '@/components/menu/menu-client';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';
import { fetchOpenEventOrNullCached, fetchEventById } from '@/lib/events';
import { WindowDetails } from '@/components/pickup-windows';
import { ChevronLeft } from 'lucide-react';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { fetchItemAvailabilityForEvent } from '@/lib/item-availability-service';

export default async function MenuPage({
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
  const activeMenu = getActiveMenu(menu);
  let initialAvailability: Record<string, number | null> | null = null;
  if (event) {
    try {
      initialAvailability = await fetchItemAvailabilityForEvent(event.id);
    } catch (error) {
      console.error('[menu] Unable to load item availability.', error);
    }
  }

  return (
    <main className="page-shell pb-8">
      <header className="pt-3 pb-5 sm:pt-6 sm:pb-7">
        {event ? (
          <>
            <div className="mb-3 flex items-center gap-3">
              <Link href="/events" aria-label={t('Back to events')} className="glass grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white">
                <ChevronLeft size={22} aria-hidden="true" />
              </Link>
              <h1 className="display-type text-[1.65rem] [overflow-wrap:anywhere] sm:text-4xl">{event.name}</h1>
            </div>
            <div className="sm:pl-14">
              <WindowDetails event={event} locale={locale} />
            </div>
          </>
        ) : (
          <section className="card border border-dashed border-orange-200 bg-orange-50 text-orange-700">
            <h1 className="text-lg font-semibold text-orange-800">
              {t('Ordering is currently closed.')}
            </h1>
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

      <section>
        {activeMenu.length ? (
          <MenuClient
            key={event?.id ?? 'closed'}
            menu={activeMenu}
            orderingEnabled={Boolean(event)}
            eventId={event?.id}
            initialAvailability={initialAvailability}
          />
        ) : (
          <div className="card border border-dashed border-slate-200 text-center text-base text-slate-500">
            {t('Menu coming soon.')}
          </div>
        )}
      </section>
    </main>
  );
}
