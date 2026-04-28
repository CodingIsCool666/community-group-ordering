export const revalidate = 10;

import Link from 'next/link';
import { MenuClient } from '@/components/menu/menu-client';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';
import { fetchOpenEventOrNullCached, fetchEventById } from '@/lib/events';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

const logMenuLoadError = (label: string, error: unknown) => {
  console.error(`[menu] ${label}`, error);
};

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

  const [menuResult, candidateResult] = await Promise.allSettled([
    menuPromise,
    candidatePromise,
  ]);

  const menu = menuResult.status === 'fulfilled' ? menuResult.value : [];
  if (menuResult.status === 'rejected') {
    logMenuLoadError('Unable to load menu items.', menuResult.reason);
  }

  const candidate =
    candidateResult.status === 'fulfilled' ? candidateResult.value : null;
  if (candidateResult.status === 'rejected') {
    logMenuLoadError('Unable to load ordering window.', candidateResult.reason);
  }

  let event = candidate && candidate.status === 'OPEN' ? candidate : null;
  if (!event) {
    try {
      event = await fetchOpenEventOrNullCached();
    } catch (error) {
      logMenuLoadError('Unable to load fallback ordering window.', error);
      event = null;
    }
  }
  const activeMenu = getActiveMenu(menu);

  return (
    <main className="container mx-auto flex w-full max-w-screen-lg flex-col gap-8 px-4 pt-12 pt-[env(safe-area-inset-top)] pb-[calc(var(--footer-h,64px)+env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
      <header className="space-y-8">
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
            <MenuClient
              menu={activeMenu}
              orderingEnabled={Boolean(event)}
              eventId={event?.id}
            />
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
