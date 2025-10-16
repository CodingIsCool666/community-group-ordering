export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { fetchOpenEvents, fetchUpcomingEvents } from '@/lib/events';
import { formatTz, formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

type Translator = (key: string, params?: Record<string, string | number>) => string;

type EventCardProps = {
  id: string;
  name: string;
  start_at: string;
  end_at: string;
  pickup_start: string;
  pickup_end: string;
  pickup_location: string | null;
  status: string;
};

type EventCardComponentProps = {
  event: EventCardProps;
  highlightOrdering?: boolean;
  t: Translator;
};

const EventCard = ({ event, highlightOrdering = false, t }: EventCardComponentProps) => (
  <article
    className={`rounded-3xl border px-6 py-6 shadow-sm transition ${
      highlightOrdering
        ? 'border-emerald-200 bg-emerald-50/70 hover:border-emerald-300'
        : 'border-slate-200 bg-white hover:border-slate-300'
    }`}
  >
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <p
          className={`text-xs font-semibold uppercase tracking-[0.16em] ${
            event.status === 'OPEN' ? 'text-emerald-600' : 'text-slate-500'
          }`}
        >
          {event.status === 'OPEN' ? t('Open for orders') : t('Upcoming')}
        </p>
        <h3 className="text-xl font-semibold text-slate-900">{event.name}</h3>
        <p className="text-sm text-slate-600">
          {t('Order window')}{' '}
          <span className="font-medium text-slate-800">
            {formatWindowRange(event.start_at, event.end_at)}
          </span>
        </p>
        <p className="text-sm text-slate-600">
          {t('Pickup window')}{' '}
          <span className="font-medium text-slate-800">
            {formatWindowRange(event.pickup_start, event.pickup_end)}
          </span>
        </p>
        {event.pickup_location && (
          <p className="text-sm text-slate-600">
            {t('Pickup location')}{' '}
            <span className="font-medium text-slate-800">{event.pickup_location}</span>
          </p>
        )}
      </div>
      <div
        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
          highlightOrdering ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
        }`}
      >
        {t('Pickup {{start}} - {{end}}', {
          start: formatTz(event.pickup_start, 'h:mma'),
          end: formatTz(event.pickup_end, 'h:mma'),
        })}
      </div>
    </div>
    {highlightOrdering && event.status === 'OPEN' && (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-emerald-700">
          {t('Reserve early—orders close at {{time}}', {
            time: formatTz(event.end_at, 'h:mma'),
          })}
        </span>
        <Link
          href="/menu"
          className="inline-flex items-center justify-center rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold uppercase tracking-[0.2em] text-white hover:bg-slate-800"
        >
          {t('Build this order')}
        </Link>
      </div>
    )}
  </article>
);

export default async function EventsPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [openEvents, upcomingEvents] = await Promise.all([
    fetchOpenEvents(),
    fetchUpcomingEvents(6),
  ]);

  return (
    <main className="mx-auto max-w-5xl space-y-10 px-6 py-10">
      <header className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-6 py-10 text-white shadow-lg">
        <div className="space-y-3">
          <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
            {t('Gather Kitchen')}
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t('Choose your pickup window')}
          </h1>
          <p className="max-w-3xl text-sm text-slate-200/90">
            {t(
              'Browse every scheduled window in one place. Open events accept orders right away, while upcoming windows let you plan ahead and share details with your group.',
            )}
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
          <Link
            href="/menu"
            className="inline-flex items-center rounded-full bg-white px-4 py-2 text-slate-900 shadow hover:bg-slate-100"
          >
            {t('Go to menu')}
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-white/40 px-4 py-2 text-white hover:bg-white/10"
          >
            {t('Back to home')}
          </Link>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
              {t('Open now')}
            </p>
            <h2 className="text-2xl font-bold text-slate-900">
              {t('Windows taking orders today')}
            </h2>
          </div>
          <Link
            href="/menu"
            className="inline-flex items-center rounded-full border border-emerald-200 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700 hover:bg-emerald-50"
          >
            {t('Build an order')}
          </Link>
        </div>
        {openEvents.length ? (
          <div className="grid gap-5 md:grid-cols-2">
            {openEvents.map((event) => (
              <EventCard key={event.id} event={event} highlightOrdering t={t} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-emerald-200 bg-emerald-50/70 px-5 py-6 text-center text-base text-emerald-700">
            {t('No open ordering windows at the moment. Upcoming times are listed below.')}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Plan ahead')}
          </p>
          <h2 className="text-2xl font-bold text-slate-900">{t('Upcoming pickup windows')}</h2>
        </div>
        {upcomingEvents.length ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {upcomingEvents.map((event) => (
              <EventCard key={event.id} event={event} t={t} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-5 py-6 text-center text-base text-slate-600">
            {t('New windows will be posted soon. Check back shortly.')}
          </div>
        )}
      </section>
    </main>
  );
}
