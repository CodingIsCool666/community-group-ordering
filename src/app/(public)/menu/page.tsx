export const revalidate = 10;

import Link from 'next/link';
import { MenuClient } from '@/components/menu/menu-client';
import { fetchMenuCached, getActiveMenu } from '@/lib/menu';
import { fetchOpenEventOrNullCached, fetchEventById } from '@/lib/events';
import { fetchPublicGroupActivityForEvent } from '@/lib/group-activity-service';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

const logMenuLoadError = (label: string, error: unknown) => {
  console.error(`[menu] ${label}`, error);
};

const loadMenuSafely = async () => {
  try {
    return await fetchMenuCached();
  } catch (error) {
    logMenuLoadError('Unable to load menu items.', error);
    return [];
  }
};

const loadOpenEventSafely = async () => {
  try {
    return await fetchOpenEventOrNullCached();
  } catch (error) {
    logMenuLoadError('Unable to load ordering window.', error);
    return null;
  }
};

const loadRequestedEventSafely = async (eventId: string) => {
  try {
    return await fetchEventById(eventId);
  } catch (error) {
    logMenuLoadError('Unable to load requested ordering window.', error);
    return null;
  }
};

const loadGroupActivitySafely = async (
  event: Awaited<ReturnType<typeof fetchOpenEventOrNullCached>>,
) => {
  if (!event) return null;
  try {
    return await fetchPublicGroupActivityForEvent(event.id);
  } catch (error) {
    logMenuLoadError('Unable to load group activity.', error);
    return null;
  }
};

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; editing?: string }>;
}) {
  const params = await searchParams;
  const requestedEventId = params?.event?.trim();
  const editingOrder = params?.editing === '1';
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [menu, candidate] = await Promise.all([
    loadMenuSafely(),
    requestedEventId
      ? loadRequestedEventSafely(requestedEventId)
      : loadOpenEventSafely(),
  ]);

  let event = candidate && candidate.status === 'OPEN' ? candidate : null;
  if (!event && !editingOrder) {
    event = await loadOpenEventSafely();
  }
  const activeMenu = getActiveMenu(menu);
  const initialActivity = await loadGroupActivitySafely(event);

  return (
    <main className="container mx-auto flex w-full max-w-screen-lg flex-col gap-6 px-4 pt-8 pt-[env(safe-area-inset-top)] pb-[calc(var(--footer-h,64px)+env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
      <header className="space-y-6">
        {event ? (
          <section className="card border border-emerald-300 bg-emerald-50 text-slate-800">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <p className="text-base font-semibold text-emerald-800">
                  {t('Ordering window')}
                </p>
                <p className="text-xl font-semibold text-slate-900">
                  {formatWindowRange(event.start_at, event.end_at, locale)}
                </p>
                <p className="text-base text-slate-700">
                  {t('Pickup window')}{' '}
                  <span className="font-semibold text-slate-900">
                    {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
                  </span>
                </p>
                {event.pickup_location && (
                  <p className="text-base text-slate-700">
                    {t('Pickup location')}{' '}
                    <span className="font-semibold text-slate-900">
                      {event.pickup_location}
                    </span>
                  </p>
                )}
              </div>
              <div className="rounded-[var(--radius)] border border-emerald-300 bg-white px-4 py-4 text-base text-slate-700 shadow-sm">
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
          <section className="card border border-dashed border-orange-300 bg-orange-50 text-orange-800">
            <p className="text-base font-semibold text-orange-900">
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

      <section className="mt-2">
        {activeMenu.length ? (
          <div className="mx-auto w-full max-w-screen-lg">
            <MenuClient
              menu={activeMenu}
              orderingEnabled={Boolean(event)}
              eventId={event?.id}
              initialActivity={initialActivity}
              editingOrder={editingOrder}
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
