import { assertAdminSession } from '@/lib/auth';
import { createSupabaseServiceClient } from '@/lib/supabase/service';
import { notFound } from 'next/navigation';
import { TicketDocument, type OrderTicket } from '../ticket-document';
import PrintAuto from './print-auto';

export const dynamic = 'force-dynamic';

export default async function PrintOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await assertAdminSession();
  const { id } = await params;

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      id, customer_name, customer_email, customer_phone, notes, created_at,
      pickup_code, subtotal_cents, fee_cents, total_cents,
      order_events ( name ),
      order_items (
        id, qty, unit_price_cents, item_name_snapshot,
        order_item_options ( id, label_snapshot, price_delta_cents )
      )
    `,
    )
    .eq('id', id)
    .single();

  const order = (data ?? null) as OrderTicket | null;

  if (error || !order) {
    return notFound();
  }

  return (
    <>
      <TicketDocument orders={[order]} />
      <PrintAuto />
    </>
  );
}
