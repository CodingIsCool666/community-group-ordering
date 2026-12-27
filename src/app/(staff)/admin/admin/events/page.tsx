import EventForm from './event-form';
import EventRow from './event-row';
import { CalendarPlus, ChevronDown } from 'lucide-react';
import { fetchAllEventsService } from '@/lib/events';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';
import { fetchWindowLimitEditorData } from '@/lib/window-item-limits-service';

export default async function AdminEventsPage() {
  const [events, locale, limits] = await Promise.all([
    fetchAllEventsService(), getRequestLocale(), fetchWindowLimitEditorData(),
  ]);
  const t = createTranslator(locale);
  const openCount = events.filter((event) => event.status === 'OPEN').length;
  const upcomingCount = events.filter((event) => event.status === 'UPCOMING').length;
  const closedCount = events.filter((event) => event.status === 'CLOSED').length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">
          {t('Manage group ordering windows')}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
          {t(
            'Define the order and pickup windows. We automatically flip statuses when the window opens or closes, so use the controls below only when you need to override.',
          )}
        </p>
      </header>

      <details className="card group p-0">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-[var(--radius)] px-4 py-3 text-base font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--tint)] sm:px-6 [&::-webkit-details-marker]:hidden">
          <CalendarPlus size={20} aria-hidden />
          {t('Schedule pickup window')}
          <ChevronDown size={18} aria-hidden className="ml-auto transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-slate-200 p-4 sm:p-6">
          <EventForm />
        </div>
      </details>

      <dl className="grid grid-cols-3 divide-x divide-slate-200 text-center text-sm font-medium text-slate-600">
        <div>
          <dt>{t('Open now')}</dt>
          <dd className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">{openCount}</dd>
        </div>
        <div>
          <dt>{t('Upcoming')}</dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{upcomingCount}</dd>
        </div>
        <div>
          <dt>{t('Closed')}</dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{closedCount}</dd>
        </div>
      </dl>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">{t('Existing windows')}</h2>
        <div className="space-y-4">
          {events.map((event) => (
            <EventRow key={event.id} event={event} limitItems={limits.items}
              itemLimits={limits.overrides.filter((limit) => limit.event_id === event.id)} limitsError={limits.error} />
          ))}
          {events.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-center text-sm text-slate-500">
              {t('No events yet. Schedule your first pickup window above.')}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
