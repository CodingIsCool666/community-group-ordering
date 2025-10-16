'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import type { OrderEvent } from '@/lib/events';
import { type OrderWithItems } from '@/lib/orders-service';
import { formatCurrency } from '@/lib/utils';
import { formatTz, formatWindowRange } from '@/lib/time';
import { useTranslations } from '@/components/language-provider';

type KitchenData = {
  orders: OrderWithItems[];
  aggregates: {
    itemCounts: Record<string, { name: string; count: number }>;
    optionCounts: Record<string, { label: string; count: number }>;
  };
};

type KitchenClientProps = {
  events: OrderEvent[];
  initialEventId: string;
  initialData: KitchenData;
};

const COLUMN_STATUSES: OrderWithItems['status'][] = [
  'PENDING',
  'READY',
  'PICKED_UP',
  'CANCELLED',
];

const statusDecorations: Record<
  OrderWithItems['status'],
  { panel: string; badge: string; action: string }
> = {
  PENDING: {
    panel: 'border-amber-200 bg-amber-50/80',
    badge: 'bg-amber-100 text-amber-700',
    action: 'bg-amber-100 text-amber-700 hover:bg-amber-200',
  },
  READY: {
    panel: 'border-emerald-200 bg-emerald-50/80',
    badge: 'bg-emerald-100 text-emerald-700',
    action: 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200',
  },
  PICKED_UP: {
    panel: 'border-slate-200 bg-slate-50',
    badge: 'bg-slate-200 text-slate-700',
    action: 'bg-slate-100 text-slate-600 hover:bg-slate-200',
  },
  CANCELLED: {
    panel: 'border-rose-200 bg-rose-50/70',
    badge: 'bg-rose-100 text-rose-700',
    action: 'bg-rose-100 text-rose-700 hover:bg-rose-200',
  },
  PREPARING: {
    panel: 'border-slate-200 bg-white',
    badge: 'bg-slate-200 text-slate-700',
    action: 'bg-slate-100 text-slate-600 hover:bg-slate-200',
  },
};

const playChime = () => {
  if (typeof window === 'undefined') return;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return;
  const ctx = new AudioCtor();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = 660;
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.4);
  oscillator.stop(ctx.currentTime + 0.4);
};

export default function KitchenClient({
  events,
  initialEventId,
  initialData,
}: KitchenClientProps) {
  const t = useTranslations();
  const supabase = useMemo(() => {
    if (
      typeof window !== 'undefined' &&
      (window as unknown as { __SUPABASE_TEST_CLIENT__?: ReturnType<typeof getSupabaseBrowserClient> })
        .__SUPABASE_TEST_CLIENT__
    ) {
      return (
        window as unknown as {
          __SUPABASE_TEST_CLIENT__: ReturnType<typeof getSupabaseBrowserClient>;
        }
      ).__SUPABASE_TEST_CLIENT__;
    }
    return getSupabaseBrowserClient();
  }, []);

  const [eventId, setEventId] = useState(initialEventId);
  const [data, setData] = useState<KitchenData>(initialData);
  const [loading, setLoading] = useState(false);
  const prevOrderCount = useRef(initialData.orders.length);

  const translateStatus = useCallback(
    (status: OrderWithItems['status']) => {
      switch (status) {
        case 'PENDING':
          return t('Pending');
        case 'READY':
          return t('Ready');
        case 'PICKED_UP':
          return t('Picked up');
        case 'CANCELLED':
          return t('Cancelled');
        case 'PREPARING':
          return t('Preparing');
        default:
          return status;
      }
    },
    [t],
  );

  const statusColumns = useMemo(
    () =>
      COLUMN_STATUSES.map((status) => ({
        label: translateStatus(status),
        value: status,
      })),
    [translateStatus],
  );

  const statusActions = statusColumns;

  const fetchData = useCallback(
    async (targetEventId: string) => {
      setLoading(true);
      try {
        const response = await fetch(`/api/orders/summary?event_id=${targetEventId}`, {
          cache: 'no-store',
        });
        if (!response.ok) {
          const payload = await response.json();
          throw new Error(payload.error ?? t('Unable to load orders.'));
        }
        const payload = await response.json();
        const { data: summary } = payload;
        if (summary) {
          setData(summary);
          if (summary.orders.length > prevOrderCount.current) {
            playChime();
            toast.success(t('New order received'));
          }
          prevOrderCount.current = summary.orders.length;
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('Unable to sync orders.'));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    fetchData(eventId);
  }, [eventId, fetchData]);

  useEffect(() => {
    const channel = supabase
      .channel(`kitchen:${eventId}`)
      .on('broadcast', { event: 'orders' }, () => {
        fetchData(eventId);
      });
    channel.subscribe();
    return () => {
      channel.unsubscribe();
    };
  }, [eventId, fetchData, supabase]);

  const updateStatus = async (orderId: string, status: OrderWithItems['status']) => {
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? t('Unable to update order.'));
      }
      toast.success(t('Marked {{status}}', { status: translateStatus(status) }));
      fetchData(eventId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('Status update failed.'));
    }
  };

  const ordersByStatus = useMemo(() => {
    const map: Record<OrderWithItems['status'], OrderWithItems[]> = {
      PENDING: [],
      PREPARING: [],
      READY: [],
      PICKED_UP: [],
      CANCELLED: [],
    };
    data.orders.forEach((order) => {
      const targetStatus = order.status === 'PREPARING' ? 'READY' : order.status;
      map[targetStatus] = [...(map[targetStatus] ?? []), order];
    });
    return map;
  }, [data.orders]);

  const aggregates = data.aggregates;
  const activeEvent = events.find((event) => event.id === eventId);
  const pendingCount = ordersByStatus.PENDING?.length ?? 0;
  const readyCount = ordersByStatus.READY?.length ?? 0;
  const pickedUpCount = ordersByStatus.PICKED_UP?.length ?? 0;
  const cancelledCount = ordersByStatus.CANCELLED?.length ?? 0;
  const totalOrders = data.orders.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Kitchen dashboard')}
          </p>
          <h1 className="text-3xl font-bold text-slate-900">{t('Live orders')}</h1>
          {activeEvent && (
            <p className="text-sm text-slate-500">
              {t('Event: {{name}} - {{window}}', {
                name: activeEvent.name,
                window: formatWindowRange(activeEvent.start_at, activeEvent.end_at),
              })}
              {activeEvent.pickup_location && (
                <>
                  {' - '}
                  {t('Location: {{location}}', { location: activeEvent.pickup_location })}
                </>
              )}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            {t('Event')}
          </label>
          <select
            value={eventId}
            onChange={(event) => setEventId(event.target.value)}
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryCard label={t('Total orders')} value={totalOrders} />
        <SummaryCard
          label={translateStatus('PENDING')}
          value={pendingCount}
          accent="text-amber-700 bg-amber-50 border-amber-200"
        />
        <SummaryCard
          label={translateStatus('READY')}
          value={readyCount}
          accent="text-emerald-700 bg-emerald-50 border-emerald-200"
        />
        <SummaryCard
          label={translateStatus('PICKED_UP')}
          value={pickedUpCount}
          accent="text-slate-700 bg-slate-50 border-slate-200"
        />
        <SummaryCard
          label={translateStatus('CANCELLED')}
          value={cancelledCount}
          accent="text-rose-700 bg-rose-50 border-rose-200"
        />
      </div>

      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
          <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          {t('Syncing latest orders...')}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {statusColumns.map((status) => {
            const decoration = statusDecorations[status.value];
            const orders = ordersByStatus[status.value] ?? [];
            return (
              <section
                key={status.value}
                className={`rounded-3xl px-5 py-5 shadow-sm ${decoration.panel}`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-700">
                    {status.label}
                  </h2>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${decoration.badge}`}
                  >
                    {orders.length}
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  {orders.map((order) => (
                    <article
                      key={order.id}
                      className="rounded-2xl border border-white/50 bg-white/85 px-4 py-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {order.customer_name}
                          </p>
                          {order.pickup_code && (
                            <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-slate-500">
                              {t('Code: {{code}}', { code: order.pickup_code })}
                            </p>
                          )}
                          <p className="text-xs text-slate-500">
                            {t('Placed {{time}}', {
                              time: formatTz(order.created_at, 'MMM d - h:mma'),
                            })}
                          </p>
                          {order.notes && (
                            <p className="text-xs italic text-slate-500">
                              {t('Pickup note: {{note}}', { note: order.notes })}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {statusActions.map((target) => (
                            <button
                              key={target.value}
                              onClick={() => updateStatus(order.id, target.value)}
                              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                                order.status === target.value
                                  ? 'bg-slate-900 text-white'
                                  : statusDecorations[target.value]?.action
                              }`}
                            >
                              {target.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="mt-3 space-y-2 text-sm text-slate-700">
                        {order.order_items.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-100 bg-white px-3 py-2 shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {t('{{quantity}} × {{item}}', {
                                    quantity: item.qty,
                                    item: item.item_name_snapshot,
                                  })}
                                </p>
                                {item.order_item_options.length > 0 && (
                                  <ul className="mt-1 space-y-1 text-xs text-slate-500">
                                    {item.order_item_options.map((opt) => (
                                      <li key={opt.id}>{opt.label_snapshot}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                              <span className="text-sm font-semibold text-slate-800">
                                {formatCurrency(item.unit_price_cents * item.qty)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex justify-between text-sm font-semibold text-slate-900">
                        <span>{t('Total')}</span>
                        <span>{formatCurrency(order.total_cents)}</span>
                      </div>
                    </article>
                  ))}
                  {orders.length === 0 && (
                    <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-xs text-slate-500">
                      {t('No orders in this column.')}
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
        <aside className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50/70 p-4">
          <SummaryList
            title={t('Item counts')}
            emptyLabel={t('Waiting for items...')}
            entries={aggregates.itemCounts}
          />
          <SummaryList
            title={t('Option counts')}
            emptyLabel={t('Option totals will appear here.')}
            entries={aggregates.optionCounts}
          />
        </aside>
      </div>
    </div>
  );
}

const SummaryCard = ({
  label,
  value,
  accent = 'text-slate-900 bg-white border-slate-200',
}: {
  label: string;
  value: number;
  accent?: string;
}) => (
  <div className={`rounded-2xl border px-4 py-4 ${accent}`}>
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-current/60">
      {label}
    </p>
    <p className="mt-2 text-2xl font-bold text-current">{value}</p>
  </div>
);

const SummaryList = ({
  title,
  entries,
  emptyLabel,
}: {
  title: string;
  entries: Record<string, { name?: string; label?: string; count: number }>;
  emptyLabel: string;
}) => {
  const hasEntries = Object.keys(entries).length > 0;
  return (
    <section>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        {title}
      </p>
      <div className="mt-3 space-y-1">
        {hasEntries ? (
          Object.entries(entries).map(([key, value]) => (
            <div
              key={key}
              className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm"
            >
              <span>{value.name ?? value.label ?? key}</span>
              <span className="font-mono font-semibold text-slate-700">
                {value.count}
              </span>
            </div>
          ))
        ) : (
          <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-500">
            {emptyLabel}
          </p>
        )}
      </div>
    </section>
  );
};
