import { DashboardClient } from './dashboard-client';
import { createSupabaseServiceClient } from '@/lib/supabase/service';
import { sortAdminEvents } from '@/lib/admin-events';

type EventItemTotal = {
  event_id: string;
  event_name: string;
  item_name: string;
  qty: number;
  total_cents: number;
};

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const supabase = createSupabaseServiceClient();

  const [perEventResponse, eventsResponse] = await Promise.all([
    supabase.rpc('admin_event_item_totals'),
    supabase
      .from('order_events')
      .select('id,name,start_at,end_at,pickup_start,pickup_end,status')
      .order('start_at', { ascending: true }),
  ]);

  if (perEventResponse.error || eventsResponse.error) {
    console.error(perEventResponse.error ?? eventsResponse.error);
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 px-6 py-6 text-rose-700">
        Failed to load aggregated totals. Please try again.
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

  const eventsData = (eventsResponse.data ?? []) as {
    id: string;
    name: string;
    start_at: string;
    end_at: string;
    pickup_start: string;
    pickup_end: string;
    status: 'UPCOMING' | 'OPEN' | 'CLOSED';
  }[];
  const events = sortAdminEvents(eventsData).map((event) => ({ ...event }));

  return <DashboardClient events={events} rows={perEventRows} />;
}
