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
import { buttonClasses } from '@/components/ui/button-classes';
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
    badge: 'bg-amber-600 text-white',
    highlight: 'ring-amber-300',
  },
  PREPARING: {
    panel: 'border-sky-200 bg-sky-50/70',
    badge: 'bg-sky-600 text-white',
    highlight: 'ring-sky-300',
  },
  READY: {
    panel: 'border-emerald-200 bg-emerald-50/70',
    badge: 'bg-emerald-600 text-white',
    highlight: 'ring-emerald-300',
  },
  PICKED_UP: {
    panel: 'border-slate-200 bg-slate-50',
    badge: 'bg-slate-600 text-white',
    highlight: 'ring-slate-300',
  },
  PAID: {
    panel: 'border-cyan-200 bg-cyan-50/70',
    badge: 'bg-cyan-600 text-white',
    highlight: 'ring-cyan-300',
  },
  CANCELLED: {
    panel: 'border-rose-200 bg-rose-50/70',
    badge: 'bg-rose-600 text-white',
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
      <div className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              {t('Kitchen dashboard')}
            </p>
            <h1 className="text-3xl font-semibold text-slate-900 leading-snug">
              {t('Live orders')}
            </h1>
            {activeEvent && (
              <p className="text-sm text-slate-600">
                {formatWindowRange(activeEvent.start_at, activeEvent.end_at, locale)}
                {activeEvent.pickup_location
                  ? ` Â· ${activeEvent.pickup_location}`
                  : ''}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Label
                htmlFor="event-select"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
              >
                {t('Event')}
              </Label>
              <select
                id="event-select"
                value={eventId}
                onChange={(event) => setEventId(event.target.value)}
                className="select max-w-xs text-sm font-semibold text-slate-700"
              >
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Label
                htmlFor="order-search"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"
              >
                {t('Search')}
              </Label>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden
                />
                <Input
                  id="order-search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder={t('Search by name, phone, or order number')}
                  className="!pl-10 !pr-10 text-sm font-semibold text-slate-700"
                />
                {searchTerm ? (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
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
              className="no-print inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              <Printer className="h-4 w-4" aria-hidden />
              {t('Print all receipts')}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard label={t('Total orders')} value={pinnedCounts.total} />
        <SummaryCard
          label={translateStatus('PENDING')}
          value={pinnedCounts.pending}
          accent="border-amber-200 bg-amber-50 text-amber-700"
        />
        <SummaryCard
          label={translateStatus('PAID')}
          value={pinnedCounts.paid}
          accent="border-cyan-200 bg-cyan-50 text-cyan-700"
        />
        <SummaryCard
          label={translateStatus('PICKED_UP')}
          value={pinnedCounts.pickedUp}
          accent="border-slate-200 bg-slate-50 text-slate-700"
        />
        <SummaryCard
          label={translateStatus('CANCELLED')}
          value={pinnedCounts.cancelled}
          accent="border-rose-200 bg-rose-50 text-rose-700"
        />
      </div>

      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
          <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          {t('Syncing latest orders...')}
        </div>
      )}

      {!isDesktop && (
        <div className="sticky top-[72px] z-30 -mx-4 border-y border-slate-200 bg-[var(--bg)] px-4 py-3">
          <div className="flex gap-2 overflow-x-auto rounded-full border border-slate-200 bg-white p-1">
            {mobileStatusTabs.map((tab) => {
              const active = tab.value === activeStatus;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setActiveStatus(tab.value)}
                  className={cn(
                    buttonClasses({
                      variant: active ? 'primary' : 'ghost',
                      size: 'sm',
                      className:
                        'min-w-[120px] justify-center rounded-full px-3 text-xs font-semibold',
                    }),
                    active ? 'shadow-[var(--shadow-soft)]' : 'bg-transparent',
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1 text-[10px] font-bold">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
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
              <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.2em] text-rose-700">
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
              <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.2em] text-slate-600">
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
          <div className="space-y-4 lg:sticky lg:top-32">
            <div className="rounded-3xl border border-slate-200 bg-slate-50/60 p-4 shadow-sm">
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
    <section className={cn('rounded-3xl px-5 py-5 shadow-sm', styles.panel)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-700">
          {translateStatus(status)}
        </h2>
        <span
          className={cn(
            'rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]',
            styles.badge,
          )}
        >
          {orders.length}
        </span>
      </div>
      <div className="mt-4 space-y-3">
        {orders.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-4 text-xs text-slate-500">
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
        'space-y-4 rounded-3xl border border-white/60 bg-white/90 px-4 py-4 shadow-sm transition',
        highlighted && `ring-2 ring-offset-2 ${styles.highlight}`,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-lg font-semibold text-slate-900">{order.customer_name}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {order.pickup_code && (
              <span className="font-mono font-semibold uppercase tracking-[0.2em] text-slate-700">
                {t('Code {{code}}', { code: order.pickup_code })}
              </span>
            )}
            {relativeTime && <span>{relativeTime}</span>}
          </div>
          {order.notes && (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-700">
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
              'rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]',
              styles.badge,
            )}
          >
            {translateStatus(status)}
          </span>
          {paid && status !== 'PAID' && (
            <span className="rounded-full bg-cyan-600 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
              {t('Paid')}
            </span>
          )}
          <PrintOrderButton orderId={order.id} />
        </div>
      </div>
      <div className="space-y-2 text-sm text-slate-700">
        {order.order_items.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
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
              <span className="text-sm font-semibold text-slate-800">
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
      <div className="grid grid-cols-3 gap-2">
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
            className="h-11 justify-center text-xs font-semibold uppercase tracking-[0.2em]"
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
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Item counts')}
        </p>
        <div className="mt-2 space-y-2">
          {hasItemCounts ? (
            Object.entries(itemCounts).map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <span>{itemNicknames[key] ?? value.name ?? key}</span>
                <span className="font-mono font-semibold text-slate-700">
                  {value.count}
                </span>
              </div>
            ))
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
              {t('Waiting for items...')}
            </p>
          )}
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Modifier counts')}
        </p>
        <div className="mt-2 space-y-2">
          {hasOptionCounts ? (
            Object.entries(optionCounts).map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <span>{value.label ?? key}</span>
                <span className="font-mono font-semibold text-slate-700">
                  {value.count}
                </span>
              </div>
            ))
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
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
  accent = 'border-slate-200 bg-white text-slate-900',
}: {
  label: string;
  value: number;
  accent?: string;
}) => (
  <div className={cn('rounded-2xl border px-4 py-4 shadow-sm', accent)}>
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
      {label}
    </p>
    <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
  </div>
);
