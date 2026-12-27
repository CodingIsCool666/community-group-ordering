import EventForm from './event-form';
import EventRow from './event-row';
import { fetchAllEventsService } from '@/lib/events';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export default async function AdminEventsPage() {
  const [events, locale] = await Promise.all([fetchAllEventsService(), getRequestLocale()]);
  const t = createTranslator(locale);
  const openEvent = events.find((event) => event.status === 'OPEN') ?? null;
  const upcomingCount = events.filter((event) => event.status === 'UPCOMING').length;
  const closedCount = events.filter((event) => event.status === 'CLOSED').length;

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Schedule pickup window')}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          {t('Manage group ordering windows')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t(
            'Define the order and pickup windows. We automatically flip statuses when the window opens or closes, so use the controls below only when you need to override.',
          )}
        </p>
        <div className="mt-5 rounded-3xl bg-slate-50/70 px-4 py-4">
          <EventForm />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          <p className="text-xs font-semibold uppercase tracking-[0.2em]">{t('Open now')}</p>
          {openEvent ? (
            <>
              <p className="mt-2 text-lg font-semibold text-emerald-900">{openEvent.name}</p>
              <p className="mt-1">
                {t('Order window:')}{' '}
                <span className="font-medium">
                  {formatWindowRange(openEvent.start_at, openEvent.end_at, locale)}
                </span>
              </p>
            </>
          ) : (
            <p className="mt-2">{t('No windows are currently open.')}</p>
          )}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Upcoming windows')}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{upcomingCount}</p>
          <p className="mt-1 text-sm text-slate-600">
            {t('Scheduled to open automatically.')}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Completed windows')}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{closedCount}</p>
          <p className="mt-1 text-sm text-slate-600">{t('Ready for reporting or archiving.')}</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">{t('Existing windows')}</h2>
        <div className="space-y-3">
          {events.map((event) => (
            <EventRow key={event.id} event={event} />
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
