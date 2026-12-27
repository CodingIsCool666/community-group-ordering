import { assertAdminSession } from '@/lib/auth';
import { createSupabaseServiceClient } from '@/lib/supabase/service';
import { notFound } from 'next/navigation';
import { TicketDocument, type OrderTicket } from '../../ticket-document';
import PrintAuto from '../../[id]/print-auto';

export const dynamic = 'force-dynamic';

export default async function PrintEventReceipts({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  await assertAdminSession();
  const { eventId } = await params;

  const supabase = createSupabaseServiceClient();

  const [{ data: ordersData, error }, { data: eventData, error: eventError }] = await Promise.all([
    supabase
      .from('orders')
      .select(
        `
        id, customer_name, customer_email, customer_phone, notes, created_at,
        pickup_code, subtotal_cents, fee_cents, total_cents, status,
        order_events ( name ),
        order_items (
          id, qty, unit_price_cents, item_name_snapshot,
          order_item_options ( id, label_snapshot, price_delta_cents )
        )
      `,
      )
      .eq('event_id', eventId)
      .neq('status', 'CANCELLED')
      .order('created_at', { ascending: true }),
    supabase.from('order_events').select('id, name').eq('id', eventId).maybeSingle(),
  ]);

  const orders = (ordersData ?? []) as OrderTicket[];

  if (error) {
    throw error;
  }

  if (eventError) {
    throw eventError;
  }

  const eventRecord = (eventData ?? null) as { id: string; name: string | null } | null;

  if (!eventRecord) {
    return notFound();
  }

  const enrichedOrders = orders.map((order) => ({
    ...order,
    order_events: order.order_events ?? { name: eventRecord.name ?? null },
  }));

  return (
    <>
      <TicketDocument orders={enrichedOrders} />
      {enrichedOrders.length > 0 ? <PrintAuto /> : null}
    </>
  );
}
