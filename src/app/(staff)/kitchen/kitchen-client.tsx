'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Printer, Search, X } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';
import type { OrderEvent } from '@/lib/events';
import type { OrderWithItems } from '@/lib/orders-service';
import { cn, formatCurrency } from '@/lib/utils';
import { formatWindowRange } from '@/lib/time';
import { useLanguage, useTranslations } from '@/components/language-provider';
import Button from '@/components/ui/button';
import { PrintOrderButton } from '@/components/kitchen/PrintOrderButton';
import { Input, Label } from '@/components/ui/input';
import { formatPhoneNumber, normalizePhoneNumber } from '@/lib/phone';

type KitchenData = {
  orders: OrderWithItems[];
  aggregates: {
    itemCounts: Record<string, { name: string; count: number }>;
    optionCounts: Record<string, { label: string; count: number }>;
  };
  itemNicknames: Record<string, string>;
};

type KitchenClientProps = {
  events: OrderEvent[];
  initialEventId: string;
  initialData: KitchenData;
};

type OrderStatus = OrderWithItems['status'];
type Translator = (key: string, params?: Record<string, string | number>) => string;

const normalizeKitchenStatus = (status: OrderStatus): OrderStatus =>
  status === 'PREPARING' || status === 'READY' ? 'PENDING' : status;

const DESKTOP_STATUSES: OrderStatus[] = ['PENDING', 'PAID', 'PICKED_UP'];
const MOBILE_STATUSES: OrderStatus[] = ['PENDING', 'PAID', 'PICKED_UP'];
const statusStyles: Record<
  OrderStatus,
  { panel: string; badge: string; highlight: string }
> = {
  PENDING: {
    panel: 'border-amber-200 bg-amber-50/70',
    badge: 'bg-amber-100 text-amber-900',
    highlight: 'ring-amber-300',
  },
  PREPARING: {
    panel: 'border-sky-200 bg-sky-50/70',
    badge: 'bg-sky-100 text-sky-900',
    highlight: 'ring-sky-300',
  },
  READY: {
    panel: 'border-emerald-200 bg-emerald-50/70',
    badge: 'bg-emerald-100 text-emerald-900',
    highlight: 'ring-emerald-300',
  },
  PICKED_UP: {
    panel: 'border-slate-200 bg-slate-50',
    badge: 'bg-slate-100 text-slate-900',
    highlight: 'ring-slate-300',
  },
  PAID: {
    panel: 'border-cyan-200 bg-cyan-50/70',
    badge: 'bg-cyan-100 text-cyan-900',
    highlight: 'ring-cyan-300',
  },
  CANCELLED: {
    panel: 'border-rose-200 bg-rose-50/70',
    badge: 'bg-rose-100 text-rose-900',
    highlight: 'ring-rose-300',
  },
};

const summarizeOrdersClient = (orders: OrderWithItems[]) => {
  const itemCounts: Record<string, { name: string; count: number }> = {};
  const optionCounts: Record<string, { label: string; count: number }> = {};

  orders.forEach((order) => {
    order.order_items.forEach((item) => {
      const key = item.item_id ?? item.item_name_snapshot;
      if (!itemCounts[key]) {
        itemCounts[key] = {
          name: item.item_name_snapshot,
          count: 0,
        };
      }
      itemCounts[key].count += item.qty;
      item.order_item_options.forEach((option) => {
        if (!option.option_value_id) return;
        if (!optionCounts[option.option_value_id]) {
          optionCounts[option.option_value_id] = {
            label: option.label_snapshot,
            count: 0,
          };
        }
        optionCounts[option.option_value_id].count += item.qty;
      });
    });
  });

  return { itemCounts, optionCounts };
};

const useMediaQuery = (query: string) => {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia(query);
    const handleChange = () => setMatches(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
};

const formatRelativeTime = (timestamp: string, locale: string) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const formatter = new Intl.RelativeTimeFormat(locale || 'en', { numeric: 'auto' });
  const diffMs = date.getTime() - Date.now();
  const diffMinutes = Math.round(diffMs / 60000);
  if (Math.abs(diffMinutes) < 1) return formatter.format(0, 'minute');
  if (Math.abs(diffMinutes) < 60) return formatter.format(diffMinutes, 'minute');
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return formatter.format(diffHours, 'hour');
  const diffDays = Math.round(diffHours / 24);
  return formatter.format(diffDays, 'day');
};

const normalizeOrderSearch = (value: string) =>
  value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

type StatusAction = {
  label: string;
  target: OrderStatus;
  variant: 'primary' | 'ghost' | 'danger';
  toastLabel?: string;
  paid?: boolean;
};

const isOrderPaid = (order: OrderWithItems) =>
  Boolean(order.paid_at) || order.status === 'PAID';

const buildActionsForStatus = (
  status: OrderStatus,
  t: Translator,
  options: { isPaid?: boolean } = {},
): StatusAction[] => {
  const isPaid = options.isPaid ?? false;
  switch (normalizeKitchenStatus(status)) {
    case 'PENDING': {
      const pickupLabel = isPaid ? t('Picked up') : t('Paid & picked up');
      return [
        {
          label: pickupLabel,
          target: 'PICKED_UP',
          variant: 'primary',
          toastLabel: pickupLabel,
          paid: isPaid ? undefined : true,
        },
        ...(isPaid
          ? [
              {
                label: t('Mark unpaid'),
                target: 'PENDING',
                variant: 'ghost',
                paid: false,
              } as StatusAction,
            ]
          : [
              {
                label: t('Mark paid'),
                target: 'PENDING',
                variant: 'ghost',
                paid: true,
              } as StatusAction,
            ]),
        { label: t('Cancel'), target: 'CANCELLED', variant: 'danger' },
      ];
    }
    case 'PICKED_UP':
      return [
        { label: t('Reopen'), target: 'PENDING', variant: 'ghost' },
        ...(isPaid
          ? [
              {
                label: t('Mark unpaid'),
                target: 'PICKED_UP',
                variant: 'ghost',
                paid: false,
              } as StatusAction,
            ]
          : [
              {
                label: t('Mark paid'),
                target: 'PICKED_UP',
                variant: 'ghost',
                paid: true,
              } as StatusAction,
            ]),
        { label: t('Cancel'), target: 'CANCELLED', variant: 'danger' },
      ];
    case 'PAID':
      return buildActionsForStatus('PENDING', t, { isPaid: true });
    case 'CANCELLED':
      return [
        { label: t('Reopen'), target: 'PENDING', variant: 'ghost' },
        { label: t('Picked up'), target: 'PICKED_UP', variant: 'ghost' },
      ];
    default:
      return [];
  }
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
  const { locale } = useLanguage();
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
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);
  const [activeStatus, setActiveStatus] = useState<OrderStatus>('PENDING');
  const [recentlyCancelled, setRecentlyCancelled] = useState<OrderWithItems[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const hasOrders = data.orders.length > 0;
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const prevOrderCount = useRef(initialData.orders.length);
  const dataRef = useRef(initialData);
  const highlightTimeoutRef = useRef<number | null>(null);
  const liveRegionRef = useRef<HTMLDivElement | null>(null);

  const translateStatus = useCallback(
    (status: OrderStatus) => {
      switch (normalizeKitchenStatus(status)) {
        case 'PENDING':
          return t('Pending');
        case 'PICKED_UP':
          return t('Picked up');
        case 'PAID':
          return t('Paid');
        case 'CANCELLED':
          return t('Cancelled');
        default:
          return status;
      }
    },
    [t],
  );

  const handleSummary = useCallback(
    (summary: KitchenData) => {
      const previousIds = new Set(dataRef.current.orders.map((order) => order.id));
      const newIds = summary.orders
        .filter((order) => !previousIds.has(order.id))
        .map((order) => order.id);
      if (newIds.length > 0) {
        playChime();
        const message = t('New order received');
        toast.success(message);
        if (liveRegionRef.current) {
          liveRegionRef.current.textContent = message;
        }
        setHighlightedIds(newIds);
        if (highlightTimeoutRef.current) {
          window.clearTimeout(highlightTimeoutRef.current);
        }
        highlightTimeoutRef.current = window.setTimeout(() => {
          setHighlightedIds([]);
          highlightTimeoutRef.current = null;
        }, 2200);
      }
      prevOrderCount.current = summary.orders.length;
      dataRef.current = summary;
      setData(summary);
      setRecentlyCancelled((current) =>
        current.filter(
          (order) => !summary.orders.some((existing) => existing.id === order.id),
        ),
      );
    },
    [t],
  );

  const fetchData = useCallback(
    async (targetEventId: string, options: { showSpinner?: boolean } = {}) => {
      const { showSpinner = true } = options;
      if (showSpinner) {
        setLoading(true);
      }
      try {
        const response = await fetch(`/api/orders/summary?event_id=${targetEventId}`, {
          cache: 'no-store',
        });
        if (!response.ok) {
          const payload = await response.json();
          throw new Error(payload.error ?? t('Unable to load orders.'));
        }
        const payload = await response.json();
        if (payload?.data) {
          handleSummary({
            ...payload.data,
            itemNicknames: payload.data.itemNicknames ?? {},
          });
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('Unable to sync orders.'));
      } finally {
        if (showSpinner) {
          setLoading(false);
        }
      }
    },
    [handleSummary, t],
  );

  const handlePrintAll = useCallback(() => {
    if (!hasOrders || typeof window === 'undefined') return;
    const url = `/admin/kitchen/print/event/${eventId}`;
    window.open(url, '_blank', 'noopener');
  }, [eventId, hasOrders]);

  useEffect(() => {
    fetchData(eventId);
  }, [eventId, fetchData]);

  useEffect(() => {
    const channel = supabase
      .channel(`kitchen:${eventId}`)
      .on('broadcast', { event: 'orders' }, () => {
        fetchData(eventId, { showSpinner: false });
      });
    channel.subscribe();
    return () => {
      channel.unsubscribe();
    };
  }, [eventId, fetchData, supabase]);

  useEffect(() => () => {
    if (highlightTimeoutRef.current) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
  }, []);

  const updateStatus = async (
    orderId: string,
    status: OrderStatus,
    options?: { toastLabel?: string; paid?: boolean },
  ) => {
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, paid: options?.paid }),
      });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? t('Unable to update order.'));
      }
      const previousOrder = dataRef.current.orders.find((order) => order.id === orderId);
      const previousStatus = previousOrder
        ? normalizeKitchenStatus(previousOrder.status)
        : undefined;
      const previousPaid = Boolean(previousOrder?.paid_at);
      const nextPaid =
        typeof options?.paid === 'boolean' ? options.paid : previousPaid;
      const nextPaidAt =
        typeof options?.paid === 'boolean'
          ? options.paid
            ? previousOrder?.paid_at ?? new Date().toISOString()
            : null
          : previousOrder?.paid_at ?? null;
      setData((previous) => {
        const updatedOrders = previous.orders.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status,
                paid_at: nextPaidAt,
              }
            : order,
        );
        const nextSummary = {
          orders: updatedOrders,
          aggregates: summarizeOrdersClient(updatedOrders),
          itemNicknames: previous.itemNicknames,
        };
        dataRef.current = nextSummary;
        return nextSummary;
      });
      if (status === 'CANCELLED' && previousOrder) {
        const cancelledSnapshot: OrderWithItems = {
          ...previousOrder,
          status: 'CANCELLED',
        };
        setRecentlyCancelled((current) => {
          const withoutExisting = current.filter((order) => order.id !== orderId);
          return [...withoutExisting, cancelledSnapshot];
        });
      } else {
        setRecentlyCancelled((current) => current.filter((order) => order.id !== orderId));
      }
      const statusLabel = options?.toastLabel ?? translateStatus(status);
      const message = t('Marked {{status}}', { status: statusLabel });
      toast.success(message, {
        action:
          (previousStatus && previousStatus !== status) ||
          (typeof options?.paid === 'boolean' && previousPaid !== nextPaid)
            ? {
                label: t('Undo'),
                onClick: () =>
                  updateStatus(orderId, previousStatus ?? status, {
                    paid: previousPaid,
                  }),
              }
            : undefined,
      });
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = message;
      }
      void fetchData(eventId, { showSpinner: false });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('Status update failed.'));
    }
  };

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const normalizedPhoneSearch = normalizePhoneNumber(searchTerm);
  const normalizedOrderNumberSearch = normalizeOrderSearch(searchTerm);

  const matchesSearchTerm = useCallback(
    (order: OrderWithItems) => {
      const name = order.customer_name?.toLowerCase() ?? '';
      const phoneDigits = normalizePhoneNumber(order.customer_phone ?? '');
      const pickupCode = normalizeOrderSearch(order.pickup_code ?? '');
      const shortOrderId = normalizeOrderSearch(order.id.slice(0, 8));
      const fullOrderId = normalizeOrderSearch(order.id);

      const matchesName =
        normalizedSearch.length > 0 && name.includes(normalizedSearch);
      const matchesPhone =
        normalizedPhoneSearch.length > 0 &&
        phoneDigits.includes(normalizedPhoneSearch);
      const matchesOrderNumber =
        normalizedOrderNumberSearch.length > 0 &&
        (pickupCode.includes(normalizedOrderNumberSearch) ||
          shortOrderId.includes(normalizedOrderNumberSearch) ||
          fullOrderId.includes(normalizedOrderNumberSearch));

      return matchesName || matchesPhone || matchesOrderNumber;
    },
    [normalizedOrderNumberSearch, normalizedPhoneSearch, normalizedSearch],
  );

  const filteredOrders = useMemo(() => {
    if (!normalizedSearch) return data.orders;
    return data.orders.filter(matchesSearchTerm);
  }, [data.orders, matchesSearchTerm, normalizedSearch]);

  const filteredRecentlyCancelled = useMemo(() => {
    if (!normalizedSearch) return recentlyCancelled;
    return recentlyCancelled.filter(matchesSearchTerm);
  }, [matchesSearchTerm, normalizedSearch, recentlyCancelled]);

  const paidOrders = useMemo(
    () =>
      filteredOrders.filter(
        (order) => isOrderPaid(order) && order.status !== 'CANCELLED',
      ),
    [filteredOrders],
  );

  const ordersByStatus = useMemo(() => {
    const map: Record<OrderStatus, OrderWithItems[]> = {
      PENDING: [],
      PREPARING: [],
      READY: [],
      PICKED_UP: [],
      PAID: [],
      CANCELLED: [],
    };
    filteredOrders.forEach((order) => {
      const normalizedStatus = normalizeKitchenStatus(order.status);
      const normalized =
        normalizedStatus === 'PAID'
          ? ('PENDING' as OrderStatus)
          : normalizedStatus;
      map[normalized] = [...(map[normalized] ?? []), order];
    });
    return map;
  }, [filteredOrders]);

  const aggregates = data.aggregates;
  const activeEvent = events.find((event) => event.id === eventId);

  const archivedOrders = useMemo(() => {
    const merged = new Map<string, OrderWithItems>();
    (ordersByStatus.CANCELLED ?? []).forEach((order) => merged.set(order.id, order));
    filteredRecentlyCancelled.forEach((order) => merged.set(order.id, order));
    return Array.from(merged.values());
  }, [filteredRecentlyCancelled, ordersByStatus.CANCELLED]);

  const pinnedCounts = {
    total: filteredOrders.filter((order) => order.status !== 'CANCELLED').length,
    pending: ordersByStatus.PENDING.length,
    paid: paidOrders.length,
    pickedUp: ordersByStatus.PICKED_UP.length,
    cancelled: archivedOrders.length,
  };

  const displayedStatus = isDesktop ? null : activeStatus;

  const mobileStatusTabs = MOBILE_STATUSES.map((status) => ({
    value: status,
    label: translateStatus(status),
    count: status === 'PAID' ? paidOrders.length : ordersByStatus[status]?.length ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--primary)]">
            {t('Kitchen dashboard')}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {t('Live orders')}
          </h1>
          {activeEvent && (
            <p className="text-sm text-slate-600">
              {formatWindowRange(activeEvent.start_at, activeEvent.end_at, locale)}
              {activeEvent.pickup_location
                ? ` · ${activeEvent.pickup_location}`
                : ''}
            </p>
          )}
        </div>
        <div className="card grid gap-3 p-4 sm:grid-cols-2 sm:items-end sm:gap-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <div className="flex min-w-0 flex-col gap-2">
            <Label
              htmlFor="event-select"
              className="text-sm font-semibold text-slate-700"
            >
              {t('Event')}
            </Label>
            <select
              id="event-select"
              value={eventId}
              onChange={(event) => setEventId(event.target.value)}
              className="select min-w-0"
            >
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <Label
              htmlFor="order-search"
              className="text-sm font-semibold text-slate-700"
            >
              {t('Search')}
            </Label>
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <Input
                id="order-search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder={t('Search by name, phone, or order number')}
                className="pr-11 pl-10"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 place-items-center rounded-full text-slate-500 transition-colors hover:text-slate-900"
                >
                  <X className="h-4 w-4" aria-hidden />
                  <span className="sr-only">{t('Clear search')}</span>
                </button>
              ) : null}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintAll}
            disabled={!hasOrders}
            className="no-print min-h-12 w-full sm:col-span-2 sm:w-auto lg:col-span-1"
          >
            <Printer className="h-4 w-4" aria-hidden />
            {t('Print all receipts')}
          </Button>
        </div>
      </div>

      <div className="card grid grid-cols-2 divide-x divide-slate-200 px-4 py-4 text-center lg:grid-cols-5">
        <SummaryCard label={t('Total orders')} value={pinnedCounts.total} />
        <SummaryCard
          label={translateStatus('PENDING')}
          value={pinnedCounts.pending}
          accent="hidden text-amber-800 lg:flex"
        />
        <SummaryCard
          label={translateStatus('PAID')}
          value={pinnedCounts.paid}
          accent="hidden text-cyan-800 lg:flex"
        />
        <SummaryCard
          label={translateStatus('PICKED_UP')}
          value={pinnedCounts.pickedUp}
          accent="hidden text-slate-700 lg:flex"
        />
        <SummaryCard
          label={translateStatus('CANCELLED')}
          value={pinnedCounts.cancelled}
          accent="text-rose-700"
        />
      </div>

      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
          <span className="inline-flex h-2 w-2 motion-safe:animate-pulse rounded-full bg-emerald-500" />
          {t('Syncing latest orders...')}
        </div>
      )}

      {!isDesktop && (
        <div className="sticky top-[var(--header-height)] z-30">
          <div className="glass grid grid-cols-3 gap-1 rounded-[28px] p-1">
            {mobileStatusTabs.map((tab) => {
              const active = tab.value === activeStatus;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setActiveStatus(tab.value)}
                  aria-pressed={active}
                  className={cn(
                    'btn flex-col gap-1 px-1 py-2 text-xs sm:flex-row sm:gap-2 sm:text-sm',
                    active ? 'btn-primary' : 'hover:bg-slate-100',
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-black/5 px-1 text-xs tabular-nums">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {isDesktop
            ? DESKTOP_STATUSES.map((status) => (
                <StatusColumn
                  key={status}
                  status={status}
                  translateStatus={translateStatus}
                  orders={status === 'PAID' ? paidOrders : ordersByStatus[status] ?? []}
                  updateStatus={updateStatus}
                  t={t}
                  locale={locale}
                  highlightedIds={highlightedIds}
                  itemNicknames={data.itemNicknames}
                />
              ))
            : displayedStatus && (
                <StatusColumn
                  status={displayedStatus}
                  translateStatus={translateStatus}
                  orders={
                    displayedStatus === 'PAID'
                      ? paidOrders
                      : ordersByStatus[displayedStatus] ?? []
                  }
                  updateStatus={updateStatus}
                  t={t}
                  locale={locale}
                  highlightedIds={highlightedIds}
                  itemNicknames={data.itemNicknames}
                />
              )}

          {archivedOrders.length > 0 && (
            <details className="rounded-3xl border border-rose-200 bg-rose-50/70 px-5 py-4 shadow-sm">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-rose-700">
                {t('Cancelled orders')} ({archivedOrders.length})
              </summary>
              <div className="mt-3 space-y-3">
                {archivedOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    status={order.status}
                    translateStatus={translateStatus}
                    updateStatus={updateStatus}
                    t={t}
                    locale={locale}
                    highlighted={highlightedIds.includes(order.id)}
                    itemNicknames={data.itemNicknames}
                  />
                ))}
              </div>
            </details>
          )}
          {!isDesktop && (
            <details className="rounded-3xl border border-slate-200 bg-slate-50/60 px-5 py-4 shadow-sm">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-slate-600">
                {t('Aggregates')}
              </summary>
              <div className="mt-3">
                <AggregatesPanel
                  itemCounts={aggregates.itemCounts}
                  optionCounts={aggregates.optionCounts}
                  itemNicknames={data.itemNicknames}
                  t={t}
                />
              </div>
            </details>
          )}
        </div>
        {isDesktop && (
          <div className="space-y-4 lg:sticky lg:top-[calc(var(--header-height)+1rem)] lg:max-h-[calc(100dvh-var(--header-height)-2rem)] lg:overflow-y-auto">
            <div className="card p-4">
              <AggregatesPanel
                itemCounts={aggregates.itemCounts}
                optionCounts={aggregates.optionCounts}
                itemNicknames={data.itemNicknames}
                t={t}
              />
            </div>
          </div>
        )}
      </div>
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        ref={liveRegionRef}
      />
    </div>
  );
}

const StatusColumn = ({
  status,
  orders,
  translateStatus,
  updateStatus,
  t,
  locale,
  highlightedIds,
  itemNicknames,
}: {
  status: OrderStatus;
  orders: OrderWithItems[];
  translateStatus: (status: OrderStatus) => string;
  updateStatus: (
    orderId: string,
    status: OrderStatus,
    options?: { toastLabel?: string; paid?: boolean },
  ) => Promise<void>;
  t: Translator;
  locale: string;
  highlightedIds: string[];
  itemNicknames: Record<string, string>;
}) => {
  const styles = statusStyles[status];
  return (
    <section className={cn('rounded-3xl border p-3 sm:p-5', styles.panel)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">
          {translateStatus(status)}
        </h2>
        <span
          className={cn(
            'rounded-full px-3 py-1 text-sm font-semibold',
            styles.badge,
          )}
        >
          {orders.length}
        </span>
      </div>
      <div className="mt-4 space-y-3">
        {orders.length === 0 ? (
          <p className="text-sm text-slate-600">
            {t('No orders in this column.')}
          </p>
        ) : (
          orders.map((order) => {
            const normalizedOrderStatus = normalizeKitchenStatus(order.status);
            const actionStatus =
              status === 'PAID' || status === 'PENDING'
                ? ('PENDING' as OrderStatus)
                : normalizedOrderStatus;
            const cardStatus =
              status === 'PAID'
                ? ('PAID' as OrderStatus)
                : normalizedOrderStatus;
            const paid = isOrderPaid(order);
            return (
              <OrderCard
                key={order.id}
                order={order}
                status={cardStatus}
                translateStatus={translateStatus}
                updateStatus={updateStatus}
                t={t}
                locale={locale}
                highlighted={highlightedIds.includes(order.id)}
                itemNicknames={itemNicknames}
                actions={buildActionsForStatus(actionStatus, t, { isPaid: paid })}
              />
            );
          })
        )}
      </div>
    </section>
  );
};

const OrderCard = ({
  order,
  status,
  translateStatus,
  updateStatus,
  t,
  locale,
  highlighted,
  itemNicknames,
  actions,
}: {
  order: OrderWithItems;
  status: OrderStatus;
  translateStatus: (status: OrderStatus) => string;
  updateStatus: (
    orderId: string,
    status: OrderStatus,
    options?: { toastLabel?: string; paid?: boolean },
  ) => Promise<void>;
  t: Translator;
  locale: string;
  highlighted: boolean;
  itemNicknames: Record<string, string>;
  actions?: StatusAction[];
}) => {
  const styles = statusStyles[status];
  const relativeTime = formatRelativeTime(order.created_at, locale);
  const paid = isOrderPaid(order);
  const totalBags = order.order_items.reduce((sum, item) => sum + item.qty, 0);
  const actionList =
    actions ?? buildActionsForStatus(status, t, { isPaid: paid });

  return (
    <article
      className={cn(
        'space-y-3 rounded-2xl bg-white p-3 shadow-sm transition-shadow sm:p-4',
        highlighted && `ring-2 ring-offset-2 ${styles.highlight}`,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-lg font-semibold text-slate-900">{order.customer_name}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {order.pickup_code && (
              <span className="text-base font-bold text-slate-900 tabular-nums">
                {t('Code {{code}}', { code: order.pickup_code })}
              </span>
            )}
            {relativeTime && <span>{relativeTime}</span>}
          </div>
          {order.notes && (
            <span className="inline-block rounded-xl bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900">
              {t('Note: {{note}}', { note: order.notes })}
            </span>
          )}
          {order.customer_phone && (
            <p className="text-xs text-slate-600">
              {t('Phone')}:{' '}
              <span className="font-semibold text-slate-700">
                {formatPhoneNumber(order.customer_phone)}
              </span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span
            className={cn(
              'rounded-full px-3 py-1 text-sm font-semibold',
              styles.badge,
            )}
          >
            {translateStatus(status)}
          </span>
          {paid && status !== 'PAID' && (
            <span className="rounded-full bg-cyan-100 px-3 py-1 text-sm font-semibold text-cyan-900">
              {t('Paid')}
            </span>
          )}
          <PrintOrderButton orderId={order.id} />
        </div>
      </div>
      <div className="divide-y divide-slate-200 border-y border-slate-200 text-sm text-slate-700">
        {order.order_items.map((item) => (
          <div
            key={item.id}
            className="py-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">
                  {t('{{quantity}} \u00d7 {{item}}', {
                    quantity: item.qty,
                    item:
                      (item.item_id ? itemNicknames[item.item_id] : undefined) ??
                      item.item_name_snapshot,
                  })}
                </p>
                {item.order_item_options.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-500">
                    {item.order_item_options.map((opt) => (
                      <li key={opt.id}>{opt.label_snapshot}</li>
                    ))}
                  </ul>
                )}
              </div>
              <span className="shrink-0 text-sm font-semibold text-slate-800 tabular-nums">
                {formatCurrency(item.unit_price_cents * item.qty)}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-sm text-slate-700">
        <span>{t('Total bags')}</span>
        <span className="font-semibold text-slate-900">{totalBags}</span>
      </div>
      <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
        <span>{t('Total')}</span>
        <span>{formatCurrency(order.total_cents)}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {actionList.map((action) => (
          <Button
            key={`${order.id}-${action.target}`}
            variant={action.variant}
            size="md"
            disabled={order.status === action.target && action.paid === undefined}
            onClick={() =>
              updateStatus(order.id, action.target, {
                toastLabel: action.toastLabel,
                paid: action.paid,
              })
            }
            className={cn(
              'min-h-11 grow basis-auto justify-center px-3 py-2 text-sm',
              action.variant === 'danger' && 'border-red-200 bg-white text-red-700 shadow-none hover:bg-red-50',
            )}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </article>
  );
};

const AggregatesPanel = ({
  itemCounts,
  optionCounts,
  itemNicknames,
  t,
}: {
  itemCounts: Record<string, { name: string; count: number }>;
  optionCounts: Record<string, { label: string; count: number }>;
  itemNicknames: Record<string, string>;
  t: Translator;
}) => {
  const hasItemCounts = Object.keys(itemCounts).length > 0;
  const hasOptionCounts = Object.keys(optionCounts).length > 0;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-slate-700">
          {t('Item counts')}
        </p>
        <div className="mt-2 space-y-2">
          {hasItemCounts ? (
            Object.entries(itemCounts).map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 border-b border-slate-200 py-2 text-sm last:border-b-0"
              >
                <span>{itemNicknames[key] ?? value.name ?? key}</span>
                <span className="font-semibold text-slate-700 tabular-nums">
                  {value.count}
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-600">
              {t('Waiting for items...')}
            </p>
          )}
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-700">
          {t('Modifier counts')}
        </p>
        <div className="mt-2 space-y-2">
          {hasOptionCounts ? (
            Object.entries(optionCounts).map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 border-b border-slate-200 py-2 text-sm last:border-b-0"
              >
                <span>{value.label ?? key}</span>
                <span className="font-semibold text-slate-700 tabular-nums">
                  {value.count}
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-600">
              {t('Option totals will appear here.')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

const SummaryCard = ({
  label,
  value,
  accent = 'text-slate-900',
}: {
  label: string;
  value: number;
  accent?: string;
}) => (
  <div className={cn('flex flex-col-reverse justify-end gap-1 px-0.5', accent)}>
    <p className="text-xs font-medium text-slate-600 sm:text-sm">
      {label}
    </p>
    <p className="text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
  </div>
);
