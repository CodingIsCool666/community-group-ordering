import { assertAdminSession } from '@/lib/auth';
import { createSupabaseServiceClient } from '@/lib/supabase/service';
import type { Database } from '@/lib/supabase/types';
import { RESTAURANT_NAME } from '@/lib/config';
import { formatCurrency } from '@/lib/utils';
import { notFound } from 'next/navigation';
import PrintAuto from './print-auto';

export const dynamic = 'force-dynamic';

type OrderTicket =
  Database['public']['Tables']['orders']['Row'] & {
    order_events: { name: string | null } | null;
    order_items: Array<
      Database['public']['Tables']['order_items']['Row'] & {
        order_item_options: Database['public']['Tables']['order_item_options']['Row'][] | null;
      }
    > | null;
  };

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

  const lines = Array.isArray(order.order_items) ? order.order_items : [];
  const fmt = (cents?: number | null) => formatCurrency(cents ?? 0);
  const subtotalCents = order.subtotal_cents ?? 0;
  const feeCents = order.fee_cents ?? 0;
  const totalCents = subtotalCents + feeCents;
  const createdAt = order.created_at
    ? new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(order.created_at))
    : '';
  const eventName = order.order_events?.name ?? '';

  return (
    <>
      <style>{`
        @page {
          size: A4 portrait;
          margin: 12mm;
        }
        @media print {
          html, body { background: #fff !important; }
          .print-wrapper { padding: 0; background: #fff; min-height: auto; }
          .ticket { box-shadow: none; width: 100%; }
        }
        footer { display: none !important; }
        .print-wrapper {
          background: #eff3f8;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 48px 24px;
        }
        .ticket {
          width: min(100%, 720px);
          font: 18px/1.55 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang TC", "Noto Sans CJK TC", "PingFang SC", "Noto Sans CJK SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, "Noto Sans", sans-serif;
          color: #111;
          background: #fff;
          padding: 36px 40px;
          border-radius: 10px;
          box-shadow: 0 24px 70px rgba(15, 23, 42, 0.15);
        }
        .ticket h2 {
          margin: 0;
          font-size: 26px;
          font-weight: 700;
        }
        .row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
        }
        .muted {
          color: #555;
          font-size: 14px;
          margin-top: 4px;
        }
        .hr {
          border-top: 1px dashed #bbb;
          margin: 20px 0;
        }
        .label {
          white-space: pre-wrap;
          font-size: 18px;
          font-weight: 600;
        }
        .qty {
          display: inline-block;
          min-width: 32px;
          text-align: right;
          font-variant-numeric: tabular-nums;
        }
        .price {
          min-width: 80px;
          text-align: right;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
          font-size: 18px;
          font-weight: 600;
        }
        .line {
          margin-bottom: 14px;
        }
        ul {
          list-style: none;
          padding: 0;
          margin: 4px 0 0 0;
        }
        ul li {
          margin: 2px 0;
          color: #4b5563;
          font-size: 15px;
        }
        .note-block {
          margin-top: 12px;
          padding: 10px 12px;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          background: #f8fafc;
          font-size: 14px;
        }
        .brand {
          display: block;
          font-size: 18px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          margin-bottom: 6px;
        }
        .header-meta {
          font-size: 14px;
          color: #334155;
        }
        .lines-grid {
          display: grid;
          gap: 12px;
        }
        .totals {
          margin-top: 12px;
        }
        .totals span:first-child {
          font-weight: 600;
        }
        .total-row {
          font-size: 22px;
          font-weight: 700;
          margin-top: 10px;
        }
      `}</style>
      <div className="print-wrapper">
        <div className="ticket">
          <div className="header-meta">
            <span className="brand">{RESTAURANT_NAME}</span>
            {eventName ? <span>{eventName}</span> : null}
          </div>
          <h2 className="row">
            <span>{order.customer_name || 'Guest'}</span>
            <span>{order.pickup_code ? `CODE ${order.pickup_code}` : ''}</span>
          </h2>
          <div className="muted">
            {createdAt}
          </div>

          {order.notes ? (
            <div className="note-block">
              <strong>Order Note：</strong>
              <span className="label">{order.notes}</span>
            </div>
          ) : null}

          <div className="hr" />

          <div className="lines-grid">
            {lines.map((line) => {
              const qty = line.qty ?? 0;
              const base = (line.unit_price_cents ?? 0) * qty;
              const options = Array.isArray(line.order_item_options)
                ? line.order_item_options
                : [];
              const optionTotal = options.reduce(
                (sum, opt) => sum + (opt.price_delta_cents ?? 0) * qty,
                0,
              );
              const lineTotal = base + optionTotal;

              return (
                <div key={line.id} className="line break-inside-avoid">
                  <div className="row">
                    <div className="label">
                      <span className="qty">{qty}×</span> {line.item_name_snapshot}
                    </div>
                    <div className="price">{fmt(lineTotal)}</div>
                  </div>
                  {options.length > 0 ? (
                    <ul>
                      {options.map((opt) => (
                        <li key={opt.id ?? opt.label_snapshot}>{opt.label_snapshot}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="hr" />

          <div className="totals">
            <div className="row">
              <span>Subtotal</span>
              <span className="price">{fmt(subtotalCents)}</span>
            </div>
            {feeCents ? (
              <div className="row">
                <span>Fee</span>
                <span className="price">{fmt(feeCents)}</span>
              </div>
            ) : null}
            <div className="row total-row">
              <span>Total</span>
              <span className="price">{fmt(totalCents)}</span>
            </div>
          </div>
        </div>
      </div>
      <PrintAuto />
    </>
  );
}
