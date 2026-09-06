import Link from 'next/link';
import { GroupActivityFeed } from '@/components/group-activity/group-activity-feed';
import { buttonClasses } from '@/components/ui/button-classes';
import { fetchEventById, fetchOpenEventOrNullCached } from '@/lib/events';
import {
  createEmptyPublicGroupActivity,
  fetchPublicGroupActivityForEvent,
} from '@/lib/group-activity-service';
import { createTranslator } from '@/lib/i18n';
import { getRequestLocale } from '@/lib/i18n/server';

export const revalidate = 15;

const loadSelectedEvent = async (eventId?: string) => {
  try {
    return eventId
      ? await fetchEventById(eventId)
      : await fetchOpenEventOrNullCached();
  } catch (error) {
    console.error('[group-orders] Unable to load ordering window.', error);
    return null;
  }
};

export default async function GroupOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const params = await searchParams;
  const requestedEventId = params.event?.trim();
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const event = await loadSelectedEvent(requestedEventId);

  if (!event || event.status !== 'OPEN') {
    return (
      <main className="container mx-auto flex w-full max-w-screen-md flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
        <section className="rounded-[var(--radius)] border border-slate-300 bg-white p-6 text-center shadow-[var(--shadow-soft)]">
          <h1 className="text-2xl font-bold text-slate-950">
            {t('No open ordering window')}
          </h1>
          <p className="mt-3 text-base text-slate-700">
            {t('Choose an ordering window to see group activity.')}
          </p>
          <Link
            href="/events"
            className={buttonClasses({
              variant: 'primary',
              size: 'lg',
              className: 'mt-5 w-full justify-center sm:w-auto',
            })}
          >
            {t('Back to events')}
          </Link>
        </section>
      </main>
    );
  }

  let initialActivity = createEmptyPublicGroupActivity(event.id, event.name);
  try {
    initialActivity = await fetchPublicGroupActivityForEvent(event.id);
  } catch (error) {
    console.error('[group-orders] Unable to load group activity.', error);
  }

  return (
    <main className="container mx-auto w-full max-w-screen-md px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <GroupActivityFeed
        eventId={event.id}
        initialActivity={initialActivity}
      />
    </main>
  );
}
