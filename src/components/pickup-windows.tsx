import Link from 'next/link';
import { ArrowRight, CalendarDays, CalendarClock, Clock3, MapPin, ChevronRight } from 'lucide-react';
import type { OrderEvent } from '@/lib/events';
import { createTranslator, type Locale } from '@/lib/i18n';
import { formatTz } from '@/lib/time';

type WindowProps = { event: OrderEvent; locale: Locale };

function WindowTime({ start, end, locale }: { start: string; end: string; locale: Locale }) {
  const sameDay = formatTz(start, 'yyyy-MM-dd') === formatTz(end, 'yyyy-MM-dd');
  const time = (value: string) => formatTz(value, 'h:mm a');
  const date = (value: string) => formatTz(value, locale === 'en' ? 'EEE, MMM d' : 'EEE M月d', locale);
  return (
    <span className="tabular-nums">
      <span className="inline-block">{date(start)}</span>{' '}
      <span className="inline-block">
        {time(start)}{sameDay && ` – ${time(end)}`}
      </span>
      {!sameDay && <> – <span className="inline-block">{date(end)} {time(end)}</span></>}
    </span>
  );
}

export function WindowDetails({ event, locale, showLocation = true }: WindowProps & { showLocation?: boolean }) {
  const t = createTranslator(locale);
  return (
    <dl className="grid gap-2.5 text-[.9375rem] leading-relaxed text-slate-700">
      {showLocation && event.pickup_location && (
        <div className="flex items-start gap-2.5 font-semibold">
          <dt><MapPin size={17} className="mt-1" aria-hidden="true" /><span className="sr-only">{t('Pickup location')}</span></dt>
          <dd>{event.pickup_location}</dd>
        </div>
      )}
      <div className="flex items-start gap-2.5">
        <dt><Clock3 size={17} className="mt-1" aria-hidden="true" /><span className="sr-only">{t('Pickup window')}</span></dt>
        <dd className="text-slate-900">
          <span className="mr-1 font-semibold" aria-hidden="true">{t('Pickup')}</span>{' '}
          <WindowTime start={event.pickup_start} end={event.pickup_end} locale={locale} />
        </dd>
      </div>
      <div className="flex items-start gap-2.5 text-slate-600">
        <dt><CalendarClock size={17} className="mt-1" aria-hidden="true" /><span className="sr-only">{t('Order window')}</span></dt>
        <dd>
          <span className="mr-1 font-medium" aria-hidden="true">{t('Order window')}</span>{' '}
          <WindowTime start={event.start_at} end={event.end_at} locale={locale} />
        </dd>
      </div>
    </dl>
  );
}

function PickupWindow({ event, locale, open }: WindowProps & { open: boolean }) {
  const t = createTranslator(locale);
  return (
    <article className="pickup-row" aria-labelledby={`event-${event.id}`}>
      <time dateTime={event.pickup_start} aria-hidden="true" className="flex min-w-12 flex-col items-center justify-center text-[var(--primary)]">
        <span className="text-xs font-bold tracking-widest uppercase">
          {formatTz(event.pickup_start, 'MMM', locale)}
        </span>
        <span className="display-type text-[2.125rem] leading-tight md:text-[2.5rem]">
          {formatTz(event.pickup_start, 'd')}
        </span>
      </time>
      <div className="min-w-0 border-slate-300 max-sm:border-l max-sm:pl-4 lg:border-l lg:pl-6">
        <h3 id={`event-${event.id}`} className="text-[1.25rem] leading-snug font-bold sm:text-[1.375rem]">{event.name}</h3>
        {event.pickup_location && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[.9375rem] text-slate-600">
            <MapPin size={16} aria-hidden="true" className="mt-1 shrink-0" />
            {event.pickup_location}
          </p>
        )}
      </div>
      <div className="max-sm:col-span-full">
        <WindowDetails event={event} locale={locale} showLocation={false} />
      </div>
      {open && (
        <Link
          href={`/menu?event=${encodeURIComponent(event.id)}`}
          aria-describedby={`event-${event.id}`}
          className="btn btn-primary group px-5 max-sm:col-span-full sm:min-w-32"
        >
          {t('Build this order')}
          <ArrowRight size={18} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
        </Link>
      )}
    </article>
  );
}

const saturdayPickups = [
  { city: 'North', address: 'North Community Center', time: '11:00 AM – 12:00 PM' },
  { city: 'South', address: 'South Community Center', time: '12:45 PM – 1:15 PM' },
];

function SaturdayPickups({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 text-lg font-semibold">
        <CalendarDays size={20} aria-hidden="true" className="text-[var(--primary)]" />
        {t('Saturday pickups')}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-8">
        {saturdayPickups.map(({ city, address, time }) => (
          <div key={city} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-200 pt-3">
            <div>
              <p className="font-semibold">{city}</p>
              <p className="text-sm text-slate-600">{address}</p>
            </div>
            <p className="text-[.9375rem] font-semibold tabular-nums">{time}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-slate-600">{t('Provide your pickup code')}</p>
    </section>
  );
}

type PickupWindowsProps = {
  locale: Locale;
  openEvents: OrderEvent[];
  upcomingEvents: OrderEvent[];
  home?: boolean;
};

export function PickupWindows({ locale, openEvents, upcomingEvents, home }: PickupWindowsProps) {
  const t = createTranslator(locale);
  const hasOpenWindows = openEvents.length > 0;
  return (
    <>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2 className="flex items-center gap-2 text-xl font-bold sm:text-[1.625rem]">
            {hasOpenWindows && <span aria-hidden="true" className="size-2.5 rounded-full bg-emerald-700" />}
            {t(hasOpenWindows ? 'Open for orders' : 'Order window')}
          </h2>
          {home && (
            <Link href="/events" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--primary)] hover:underline sm:text-base">
              {t('Calendar')} <ChevronRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
        {hasOpenWindows ? (
          <div className="pickup-list">
            {openEvents.map((event) => <PickupWindow key={event.id} event={event} locale={locale} open />)}
          </div>
        ) : (
          <>
            <p className="text-slate-600">{t('No ordering windows are open right now.')}</p>
            <SaturdayPickups locale={locale} />
          </>
        )}
      </section>
      {(!home || upcomingEvents.length > 0) && <section className="space-y-4">
        <h2 className="section-title">{t('Upcoming pickup windows')}</h2>
        {upcomingEvents.length ? (
          <div className="pickup-list">
            {upcomingEvents.map((event) => <PickupWindow key={event.id} event={event} locale={locale} open={false} />)}
          </div>
        ) : (
          <p className="flex items-center gap-3 text-[.9375rem] text-slate-600">
            <CalendarClock size={20} className="shrink-0" aria-hidden="true" />
            {t("We'll publish the next ordering window soon. Check back later today.")}
          </p>
        )}
      </section>}
    </>
  );
}
