import { formatWindowRange } from '@/lib/time';
import { REQUIRE_OPEN_EVENT_FOR_CANCEL } from '@/lib/config';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import type { Database } from '@/lib/supabase/types';

type OrderRow = Database['public']['Tables']['orders']['Row'];
type OrderItemRow = Database['public']['Tables']['order_items']['Row'];
type OrderItemOptionRow =
  Database['public']['Tables']['order_item_options']['Row'];
type OrderEventRow = Database['public']['Tables']['order_events']['Row'];

type OrderItemForCancel = Pick<
  OrderItemRow,
  'id' | 'item_id' | 'qty' | 'unit_price_cents' | 'item_name_snapshot'
> & {
  order_item_options: Pick<
    OrderItemOptionRow,
    'id' | 'option_value_id' | 'label_snapshot'
  >[];
};

type EventForCancel = Pick<
  OrderEventRow,
  'id' | 'status' | 'pickup_start' | 'pickup_end' | 'pickup_location' | 'name'
>;

export type OrderForCancel = Pick<
  OrderRow,
  | 'id'
  | 'status'
  | 'pickup_code'
  | 'customer_name'
  | 'customer_email'
  | 'customer_phone'
  | 'notes'
  | 'share_with_group'
  | 'total_cents'
  | 'event_id'
  | 'cancel_requested_at'
  | 'cancelled_at'
> & {
  order_items: OrderItemForCancel[];
  event: EventForCancel | null;
};

export const CANCEL_ELIGIBLE_STATUSES = ['PENDING', 'PREPARING'] as const;

const CANCEL_ELIGIBLE_STATUS_SET = new Set<string>(CANCEL_ELIGIBLE_STATUSES);

const normalizePickupInput = (value: string) => value.trim();

const pickupCodesMatch = (stored: string | null, provided: string) => {
  if (!stored) return false;
  if (stored === provided) return true;
  const parsedStored = Number.parseInt(stored, 10);
  const parsedProvided = Number.parseInt(provided, 10);
  if (Number.isNaN(parsedStored) || Number.isNaN(parsedProvided)) return false;
  return parsedStored === parsedProvided;
};

export type CancelOrderSummary = {
  orderId: string;
  eventId: string;
  customerName: string;
  pickupWindow: string;
  pickupLocation: string | null;
  totalCents: number;
  items: {
    id: string;
    name: string;
    quantity: number;
    options: string[];
    lineTotalCents: number;
  }[];
};

const maskCustomerName = (name: string | null | undefined) => {
  if (!name) return 'Guest';
  const trimmed = name.trim();
  if (!trimmed) return 'Guest';
  const [firstWord] = trimmed.split(/\s+/);
  if (!firstWord) return 'Guest';
  return firstWord.slice(0, 32);
};

export const loadOrderForCancel = async (
  token: string,
): Promise<OrderForCancel | null> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
        id,
        status,
        pickup_code,
        customer_name,
        customer_email,
        customer_phone,
        notes,
        share_with_group,
        total_cents,
        event_id,
        cancel_requested_at,
        cancelled_at,
        order_items (
          id,
          item_id,
          qty,
          unit_price_cents,
          item_name_snapshot,
          order_item_options (
            id,
            option_value_id,
            label_snapshot
          )
        ),
        event:order_events (
          id,
          status,
          pickup_start,
          pickup_end,
          pickup_location,
          name
        )
      `,
    )
    .eq('cancel_token', token)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) return null;

  return data as OrderForCancel;
};

export const isCancellableStatus = (status: string) =>
  CANCEL_ELIGIBLE_STATUS_SET.has(status);

export const isEventCancellable = (event: EventForCancel | null) => {
  if (!REQUIRE_OPEN_EVENT_FOR_CANCEL) return true;
  return event?.status === 'OPEN';
};

export const doesPickupCodeMatch = (
  order: OrderForCancel,
  pickupCode: string,
) => {
  const normalized = normalizePickupInput(pickupCode);
  return pickupCodesMatch(order.pickup_code, normalized);
};

export const buildCancelSummary = (
  order: OrderForCancel,
): CancelOrderSummary => {
  const event = order.event;
  const pickupWindow =
    event && event.pickup_start && event.pickup_end
      ? formatWindowRange(event.pickup_start, event.pickup_end)
      : 'Pickup window to be announced';

  return {
    orderId: order.id,
    eventId: order.event_id ?? '',
    customerName: maskCustomerName(order.customer_name),
    pickupWindow,
    pickupLocation: event?.pickup_location ?? null,
    totalCents: order.total_cents,
    items: (order.order_items ?? []).map((item) => ({
      id: item.id,
      name: item.item_name_snapshot,
      quantity: item.qty ?? 0,
      options: (item.order_item_options ?? [])
        .map((option) => option.label_snapshot)
        .filter(Boolean),
      lineTotalCents: (item.unit_price_cents ?? 0) * (item.qty ?? 0),
    })),
  };
};

export type VerifiedOrderEditDetails = {
  orderId: string;
  eventId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  shareWithGroup: boolean;
  items: {
    itemId: string | null;
    quantity: number;
    selectedOptionValueIds: string[];
    note?: string;
  }[];
};

const ORDER_NOTE_PREFIX = 'Order Note: ';

export const buildVerifiedOrderEditDetails = (
  order: OrderForCancel,
): VerifiedOrderEditDetails => ({
  orderId: order.id,
  eventId: order.event_id ?? '',
  customerName: order.customer_name ?? '',
  customerEmail: order.customer_email ?? '',
  customerPhone: order.customer_phone ?? '',
  notes: order.notes ?? '',
  shareWithGroup: order.share_with_group ?? false,
  items: (order.order_items ?? []).map((item) => {
    const options = item.order_item_options ?? [];
    const note = options.find(
      (option) =>
        !option.option_value_id &&
        option.label_snapshot.startsWith(ORDER_NOTE_PREFIX),
    );
    return {
      itemId: item.item_id,
      quantity: item.qty ?? 0,
      selectedOptionValueIds: options
        .map((option) => option.option_value_id)
        .filter((value): value is string => Boolean(value)),
      note: note?.label_snapshot.slice(ORDER_NOTE_PREFIX.length) || undefined,
    };
  }),
});

export class OrderStatusConflictError extends Error {
  constructor() {
    super('ORDER_STATUS_CONFLICT');
    this.name = 'OrderStatusConflictError';
  }
}

export const finalizeOrderCancellation = async (
  order: OrderForCancel,
  token: string,
) => {
  const nowIso = new Date().toISOString();
  const cancelRequestedAt = order.cancel_requested_at ?? nowIso;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  const { data, error } = await supabase
    .from('orders')
    .update({
      status: 'CANCELLED',
      cancel_requested_at: cancelRequestedAt,
      cancelled_at: nowIso,
    })
    .eq('id', order.id)
    .eq('cancel_token', token)
    .in('status', Array.from(CANCEL_ELIGIBLE_STATUS_SET))
    .select('id, event_id, cancel_requested_at, cancelled_at')
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new OrderStatusConflictError();
  }

  return {
    eventId: data.event_id ?? order.event_id ?? '',
    cancelRequestedAt: data.cancel_requested_at ?? cancelRequestedAt,
    cancelledAt: data.cancelled_at ?? nowIso,
  };
};
