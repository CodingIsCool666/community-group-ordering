import Link from 'next/link';
import { fetchAllEventsService, fetchOpenEventOrNull } from '@/lib/events';
import { fetchOrdersForEvent, summarizeOrders } from '@/lib/orders-service';
import { formatCurrency } from '@/lib/utils';
import { formatTz } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export default async function AdminHomePage() {
  const [events, openEvent, locale] = await Promise.all([
    fetchAllEventsService(),
    fetchOpenEventOrNull(),
    getRequestLocale(),
  ]);
  const t = createTranslator(locale);

  const eventForSummary = openEvent ?? events[0];
  const orders = eventForSummary ? await fetchOrdersForEvent(eventForSummary.id) : [];
  const aggregates = summarizeOrders(orders);
  const totalRevenue = orders.reduce((sum, order) => sum + order.total_cents, 0);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Admin overview')}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">{t('Restaurant control')}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          {t('Import menus, schedule pickup windows, and monitor the kitchen board from one place.')}
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Open events')}
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {events.filter((event) => event.status === 'OPEN').length}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Orders today')}
            </p>
            <p className="text-2xl font-bold text-slate-900">{orders.length}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Pickup total')}
            </p>
            <p className="text-2xl font-bold text-slate-900">{formatCurrency(totalRevenue)}</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Quick links')}
            </p>
            <h2 className="text-xl font-semibold text-slate-900">{t('Daily workflow')}</h2>
          </div>
          <Link
            href="/admin/menu-import"
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t('Import menu')}
          </Link>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/admin/events"
            className="rounded-2xl border border-slate-200 px-4 py-4 hover:border-slate-400"
          >
            <p className="text-sm font-semibold text-slate-900">{t('Schedule pickup windows')}</p>
            <p className="text-xs text-slate-500">
              {t('Define order windows and pickup slots in a few clicks.')}
            </p>
          </Link>
          <Link
            href="/admin/menu"
            className="rounded-2xl border border-slate-200 px-4 py-4 hover:border-slate-400"
          >
            <p className="text-sm font-semibold text-slate-900">{t('Toggle menu items')}</p>
            <p className="text-xs text-slate-500">
              {t('Hide seasonal dishes without deleting their configuration.')}
            </p>
          </Link>
          <Link
            href="/kitchen"
            className="rounded-2xl border border-slate-200 px-4 py-4 hover:border-slate-400"
          >
            <p className="text-sm font-semibold text-slate-900">{t('Open kitchen display')}</p>
            <p className="text-xs text-slate-500">
              {t('Large-format dashboard with live orders and aggregate counts.')}
            </p>
          </Link>
        </div>
      </section>

      {eventForSummary && (
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Active window')}
            </p>
            <h2 className="text-xl font-semibold text-slate-900">{eventForSummary.name}</h2>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              {t('Order {{start}} – {{end}}', {
                start: formatTz(eventForSummary.start_at, 'MMM d h:mma', locale),
                end: formatTz(eventForSummary.end_at, 'h:mma', locale),
              })}
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {Object.values(aggregates.itemCounts)
              .slice(0, 6)
              .map((entry) => (
                <div
                  key={entry.name}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"
                >
                  <span className="font-medium text-slate-800">{entry.name}</span>
                  <span className="font-mono font-semibold text-slate-600">{entry.count}</span>
                </div>
              ))}
            {Object.keys(aggregates.itemCounts).length === 0 && (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                {t('Orders will populate once guests checkout.')}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
