export const revalidate = 10;

import { PickupWindows } from '@/components/pickup-windows';
import { fetchOpenEventsCached, fetchUpcomingEventsCached } from '@/lib/events';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export default async function EventsPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [openEvents, upcomingEvents] = await Promise.all([
    fetchOpenEventsCached(),
    fetchUpcomingEventsCached(6),
  ]);

  return (
    <main className="page-shell space-y-7 py-6 sm:space-y-10 sm:py-10">
      <h1 className="display-type text-3xl sm:text-4xl">{t('Choose your pickup window')}</h1>
      <PickupWindows locale={locale} openEvents={openEvents} upcomingEvents={upcomingEvents} />
    </main>
  );
}
