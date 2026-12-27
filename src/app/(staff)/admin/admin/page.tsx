import { DashboardClient } from './dashboard-client';
import { createSupabaseServiceClient } from '@/lib/supabase/service';
import { getRequestLocale } from '@/lib/i18n/server';
import { createTranslator } from '@/lib/i18n';

type EventItemTotal = {
  event_id: string;
  event_name: string;
  item_name: string;
  qty: number;
  total_cents: number;
};

export const dynamic = 'force-dynamic';

const isTransientFetchError = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;
  const message = String((error as { message?: string }).message ?? '').toLowerCase();
  return message.includes('fetch failed') || message.includes('network');
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function AdminDashboardPage() {
  const supabase = createSupabaseServiceClient();

  const runDashboardQueries = () =>
    Promise.all([
      supabase.rpc('admin_event_item_totals'),
      supabase.from('order_events').select('id,name').order('name'),
    ]);

  const [locale, initialQueries] = await Promise.all([
    getRequestLocale(),
    runDashboardQueries(),
  ]);
  let [perEventResponse, eventsResponse] = initialQueries;

  // Retry once for transient Supabase network failures.
  if (
    isTransientFetchError(perEventResponse.error) ||
    isTransientFetchError(eventsResponse.error)
  ) {
    await delay(300);
    [perEventResponse, eventsResponse] = await runDashboardQueries();
  }
  const t = createTranslator(locale);

  if (perEventResponse.error || eventsResponse.error) {
    console.error(perEventResponse.error ?? eventsResponse.error);
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 px-6 py-6 text-rose-700">
        {t('Failed to load aggregated totals. Please try again.')}
      </div>
    );
  }

  const rawPerEvent = (perEventResponse.data ?? []) as EventItemTotal[];
  const perEventRows = rawPerEvent.map((row) => ({
    eventId: row.event_id,
    eventName: row.event_name,
    itemName: row.item_name,
    qty: Number(row.qty ?? 0),
    totalCents: Number(row.total_cents ?? 0),
  }));

  const eventsData = (eventsResponse.data ?? []) as { id: string; name: string }[];
  const events = eventsData.map((event) => ({
    id: event.id,
    name: event.name,
  }));

  return <DashboardClient events={events} rows={perEventRows} />;
}
