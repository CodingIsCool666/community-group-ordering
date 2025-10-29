export const revalidate = 10;

import Link from 'next/link';
import { fetchOpenEventsCached, fetchUpcomingEventsCached } from '@/lib/events';
import { formatTz, formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator, type Locale as AppLocale } from '@/lib/i18n';
import { buttonClasses } from '@/components/ui';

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
  t: Translator;
  locale: AppLocale;
};

const statusTokens = {
  OPEN: {
    badge: 'bg-emerald-100 text-emerald-700',
    card: 'border-emerald-200 bg-emerald-50/70',
    accent: 'text-emerald-700',
  },
  UPCOMING: {
    badge: 'bg-slate-200 text-slate-700',
    card: 'border-slate-200 bg-white',
    accent: 'text-slate-600',
  },
};

const EventCard = ({
  event,
  t,
  locale,
}: EventCardComponentProps) => {
  const tokens = event.status === 'OPEN' ? statusTokens.OPEN : statusTokens.UPCOMING;

  return (
    <article
      className={`card border transition hover:-translate-y-1 hover:shadow-[var(--shadow-pop)] ${tokens.card}`}
      aria-labelledby={`event-${event.id}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${tokens.badge}`}
        >
          {event.status === 'OPEN' ? t('Open now') : t('Upcoming')}
        </span>
        <span className="inline-flex items-center rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
          {t('Pickup {{start}} - {{end}}', {
            start: formatTz(event.pickup_start, 'h:mma', locale),
            end: formatTz(event.pickup_end, 'h:mma', locale),
          })}
        </span>
      </div>
      <div className="mt-4 space-y-4">
        <h3
          id={`event-${event.id}`}
          className="text-xl font-semibold text-slate-900 sm:text-2xl"
        >
          {event.name}
        </h3>
        <dl className="space-y-3 text-base text-slate-600">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
            <dt className="font-semibold text-slate-500">{t('Order window')}</dt>
            <dd className="font-medium text-slate-900 sm:text-right">
              {formatWindowRange(event.start_at, event.end_at, locale)}
            </dd>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
            <dt className="font-semibold text-slate-500">{t('Pickup window')}</dt>
            <dd className="font-medium text-slate-900 sm:text-right">
              {formatWindowRange(event.pickup_start, event.pickup_end, locale)}
            </dd>
          </div>
          {event.pickup_location && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-base font-semibold text-slate-700 sm:text-lg">
                {t('Pickup location')}
              </dt>
              <dd className="sm:text-right">
                <span className="inline-flex items-center rounded-md bg-amber-200 px-2.5 py-1 text-sm font-semibold text-amber-900 shadow-sm sm:text-base">
                  {event.pickup_location}
                </span>
              </dd>
            </div>
          )}
        </dl>
      </div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className={`text-xs font-semibold uppercase tracking-[0.2em] ${tokens.accent}`}>
          {event.status === 'OPEN'
            ? t('Orders close at {{time}}', {
                time: formatTz(event.end_at, 'h:mma', locale),
              })
            : t('Plan ahead and share with your group.')}
        </span>
        <Link
          href={
            event.status === 'OPEN'
              ? `/menu?event=${encodeURIComponent(event.id)}`
              : '/menu'
          }
          className={
            event.status === 'OPEN'
              ? buttonClasses({
                  variant: 'primary',
                  size: 'md',
                  className: 'w-full justify-center rounded-full sm:w-auto',
                })
              : buttonClasses({
                  variant: 'ghost',
                  size: 'md',
                  className:
                    'w-full justify-center rounded-full border-slate-300 bg-white text-slate-700 hover:border-slate-400 sm:w-auto',
                })
          }
        >
          {event.status === 'OPEN' ? t('Start an order') : t('Preview menu')}
        </Link>
      </div>
    </article>
  );
};

export default async function EventsPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [openEvents, upcomingEvents] = await Promise.all([
    fetchOpenEventsCached(),
    fetchUpcomingEventsCached(6),
  ]);

  return (
    <main className="container mx-auto flex w-full max-w-screen-lg flex-col gap-10 px-4 pb-32 pt-12 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:px-6 lg:px-8">
      <header className="card bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white shadow-[var(--shadow-pop)]">
        <div className="space-y-3">
          <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
            {t('Gather Kitchen')}
          </span>
          <h1 className="text-3xl font-semibold leading-snug sm:text-4xl">
            {t('Choose your pickup window')}
          </h1>
          <p className="text-base leading-relaxed text-slate-200/90 sm:text-lg">
            {t(
              'Browse every scheduled window in one place. Open events accept orders right away, while upcoming windows help you plan ahead with the team.',
            )}
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-3 text-base font-semibold sm:flex-row sm:flex-wrap">
          <Link
            href="/menu"
            className={buttonClasses({
              variant: 'primary',
              size: 'md',
              className: 'w-full justify-center rounded-full sm:w-auto',
            })}
          >
            {t('Go to menu')}
          </Link>
          <Link
            href="/"
            className={buttonClasses({
              variant: 'ghost',
              size: 'md',
              className:
                'w-full justify-center rounded-full border-white/20 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 sm:w-auto',
            })}
          >
            {t('Back to home')}
          </Link>
        </div>
      </header>

      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
              {t('Open now')}
            </p>
            <h2 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
              {t('Windows taking orders today')}
            </h2>
          </div>
          <Link
            href="/menu"
            className={buttonClasses({
              variant: 'ghost',
              size: 'md',
              className:
                'w-full justify-center rounded-full border-emerald-200 bg-white text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 sm:w-auto',
            })}
          >
            {t('Build an order')}
          </Link>
        </div>
        {openEvents.length ? (
          <div className="grid gap-5">
            {openEvents.map((event) => (
              <EventCard key={event.id} event={event} t={t} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="card border border-dashed border-emerald-200 bg-emerald-50/70 text-center text-base text-emerald-700">
            {t('No open ordering windows at the moment. Upcoming times are listed below.')}
          </div>
        )}
      </section>

      <section className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Plan ahead')}
          </p>
          <h2 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
            {t('Upcoming pickup windows')}
          </h2>
        </div>
        {upcomingEvents.length ? (
          <div className="grid gap-5">
            {upcomingEvents.map((event) => (
              <EventCard key={event.id} event={event} t={t} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="card border border-dashed border-slate-300 bg-white text-center text-base text-slate-600">
            {t('New windows will be posted soon. Check back shortly.')}
          </div>
        )}
      </section>
    </main>
  );
}
