import { fetchOpenEventOrNull, fetchUpcomingEvents } from '@/lib/events';
import { fetchMenu, getActiveMenu } from '@/lib/menu';
import { CheckoutClient } from '@/components/checkout/checkout-client';
import { formatWindowRange } from '@/lib/time';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

export default async function CheckoutPage() {
  const locale = await getRequestLocale();
  const t = createTranslator(locale);
  const [event, menu] = await Promise.all([fetchOpenEventOrNull(), fetchMenu()]);
  const activeMenu = getActiveMenu(menu);

  if (!event) {
    const upcoming = await fetchUpcomingEvents(3);
    return (
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-10">
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Checkout closed')}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            {t('No active ordering window')}
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {t(
              "We open checkout as soon as the next pickup window goes live. In the meantime, review what's coming up so you can plan ahead.",
            )}
          </p>
        </div>
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">{t('Upcoming windows')}</h2>
          {upcoming.length === 0 && (
            <p className="text-sm text-slate-500">
              {t('New pickup windows will be posted soon. Check back later today.')}
            </p>
          )}
          {upcoming.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600"
            >
              <p className="font-semibold text-slate-900">{entry.name}</p>
              <p>
                Order:&nbsp;
                <span className="font-medium text-slate-800">
                  {formatWindowRange(entry.start_at, entry.end_at)}
                </span>
              </p>
              <p>
                Pickup:&nbsp;
                <span className="font-medium text-slate-800">
                  {formatWindowRange(entry.pickup_start, entry.pickup_end)}
                </span>
              </p>
            </div>
          ))}
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <div className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
          {t('Pickup window')}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{event.name}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {t('Pickup:')}{' '}
          <span className="font-medium text-slate-800">
            {formatWindowRange(event.pickup_start, event.pickup_end)}
          </span>
        </p>
      </div>
      <CheckoutClient
        menu={activeMenu}
        eventId={event.id}
        eventName={event.name}
        eventPickupWindow={formatWindowRange(event.pickup_start, event.pickup_end)}
      />
    </main>
  );
}
