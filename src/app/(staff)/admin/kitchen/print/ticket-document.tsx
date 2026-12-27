import { RESTAURANT_NAME } from '@/lib/config';
import type { Database } from '@/lib/supabase/types';
import { formatCurrency } from '@/lib/utils';

export type OrderTicket =
  Database['public']['Tables']['orders']['Row'] & {
    order_events: { name: string | null } | null;
    order_items: Array<
      Database['public']['Tables']['order_items']['Row'] & {
        order_item_options: Database['public']['Tables']['order_item_options']['Row'][] | null;
      }
    > | null;
  };

const formatTimestamp = (timestamp?: string | null) => {
  if (!timestamp) return '';
  try {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
};

const formatNoteLabel = (note?: string | null) => (note ? note.trim() : '');

const lineTotal = (qty: number, unit: number, options: number) => qty * unit + options;

const getOptionTotal = (
  qty: number,
  options: Database['public']['Tables']['order_item_options']['Row'][] | null,
) =>
  (options ?? []).reduce((sum, option) => sum + (option.price_delta_cents ?? 0) * qty, 0);

type TicketDocumentProps = {
  orders: OrderTicket[];
};

export const TicketDocument = ({ orders }: TicketDocumentProps) => {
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
          .ticket-stack { gap: 24px; }
          .ticket { box-shadow: none; width: 100%; page-break-inside: avoid; break-inside: avoid; }
          .ticket:not(:last-child) { page-break-after: always; }
        }
        footer { display: none !important; }
        .print-wrapper {
          background: #eff3f8;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 48px 24px;
        }
        .ticket-stack {
          width: min(100%, 720px);
          display: flex;
          flex-direction: column;
          gap: 32px;
        }
        .ticket {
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
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .muted {
          color: #555;
          font-size: 14px;
          margin-top: 4px;
        }
        .row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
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
          margin-bottom: 6px;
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
        .empty-state {
          width: min(100%, 540px);
          text-align: center;
          padding: 48px;
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 24px 70px rgba(15, 23, 42, 0.12);
          font: 18px/1.55 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang TC", "Noto Sans CJK TC", "PingFang SC", "Noto Sans CJK SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, "Noto Sans", sans-serif;
        }
        .empty-state h2 {
          font-size: 28px;
          margin-bottom: 12px;
        }
        .empty-state p {
          color: #475569;
          margin: 0;
        }
      `}</style>
      <div className="print-wrapper">
        {orders.length === 0 ? (
          <div className="empty-state">
            <h2>No receipts to print</h2>
            <p>Orders will appear here once they are placed.</p>
          </div>
        ) : (
          <div className="ticket-stack">
            {orders.map((order) => {
              const lines = Array.isArray(order.order_items) ? order.order_items : [];
              const subtotalCents = order.subtotal_cents ?? 0;
              const feeCents = order.fee_cents ?? 0;
              const totalCents = order.total_cents ?? subtotalCents + feeCents;
              const createdAt = formatTimestamp(order.created_at);
              const eventName = order.order_events?.name ?? '';
              const note = formatNoteLabel(order.notes);

              return (
                <article key={order.id} className="ticket">
                  <div className="header-meta">
                    <span className="brand">{RESTAURANT_NAME}</span>
                    {eventName ? <span>{eventName}</span> : null}
                  </div>
                  <h2>
                    <span>{order.customer_name || 'Guest'}</span>
                    <span>{order.pickup_code ? `CODE ${order.pickup_code}` : ''}</span>
                  </h2>
                  {createdAt ? <div className="muted">{createdAt}</div> : null}

                  {note ? (
                    <div className="note-block">
                      <strong>Order Notes</strong>
                      <div className="label">{note}</div>
                    </div>
                  ) : null}

                  <div className="hr" />

                  <div className="lines-grid">
                    {lines.map((line) => {
                      const qty = line.qty ?? 0;
                      const options = Array.isArray(line.order_item_options)
                        ? line.order_item_options
                        : [];
                      const optionsTotal = getOptionTotal(qty, options);
                      const total = lineTotal(qty, line.unit_price_cents ?? 0, optionsTotal);

                      return (
                        <div key={line.id} className="line break-inside-avoid">
                          <div className="row">
                            <div className="label">
                              <span className="qty">{qty}×</span> {line.item_name_snapshot}
                            </div>
                            <div className="price">{formatCurrency(total)}</div>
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
                      <span className="price">{formatCurrency(subtotalCents)}</span>
                    </div>
                    {feeCents ? (
                      <div className="row">
                        <span>Fee</span>
                        <span className="price">{formatCurrency(feeCents)}</span>
                      </div>
                    ) : null}
                    <div className="row total-row">
                      <span>Total</span>
                      <span className="price">{formatCurrency(totalCents)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
