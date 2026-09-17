import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { SERVICE_FEE } from '@/lib/config';
import { sendOrderUpdateEmail } from '@/lib/email';
import { syncOrderEventStatuses } from '@/lib/events';
import { broadcastKitchenEvent } from '@/lib/realtime';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import type { Database } from '@/lib/supabase/types';
import { formatWindowRange } from '@/lib/time';
import { assertMinimumQuantity } from '@/lib/minimum-quantity';
import {
  doesPickupCodeMatch,
  isCancellableStatus,
  isEventCancellable,
  loadOrderForCancel,
} from './cancel';

type MenuItemRow = Database['public']['Tables']['menu_items']['Row'] & {
  item_options: (Database['public']['Tables']['item_options']['Row'] & {
    item_option_values: Database['public']['Tables']['item_option_values']['Row'][];
  })[];
};

const trimOptional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length ? trimmed : undefined;
    }
    return value;
  }, schema.optional());

export const editOrderSchema = z.object({
  token: z.string().uuid(),
  pickup_code: z.preprocess(
    (value) => (typeof value === 'number' ? String(value) : value),
    z.string().trim().min(1).max(10).regex(/^\d+$/),
  ),
  event_id: z.string().uuid(),
  customer_name: z.string().trim().min(1, 'Enter your name.'),
  customer_email: z.string().trim().email('Enter a valid email address.'),
  customer_phone: trimOptional(
    z.string().min(7, 'Enter a phone number with at least 7 digits.'),
  ),
  notes: trimOptional(z.string().max(280)),
  share_with_group: z.boolean().default(false),
  items: z
    .array(
      z.object({
        item_id: z.string().uuid(),
        qty: z.number().int().positive(),
        selected_option_value_ids: z.array(z.string().uuid()).default([]),
        notes: trimOptional(z.string().max(280)),
      }),
    )
    .min(1, 'Add at least one item to your order.'),
});

export type EditOrderInput = z.infer<typeof editOrderSchema>;

type PreparedItem = {
  id: string;
  item_id: string;
  qty: number;
  unit_price_cents: number;
  item_name_snapshot: string;
};

type PreparedOption = {
  id: string;
  order_item_id: string;
  option_value_id: string | null;
  price_delta_cents: number;
  label_snapshot: string;
};

const raiseSupabaseError = (error: unknown, fallback: string): never => {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: string }).message).trim();
    if (message.includes('ORDER_STATUS_CONFLICT')) {
      throw new OrderEditConflictError();
    }
  }
  throw new Error(fallback);
};

export class OrderEditConflictError extends Error {
  constructor() {
    super('Order can no longer be changed.');
    this.name = 'OrderEditConflictError';
  }
}

const prepareOrderContents = async (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  items: EditOrderInput['items'],
) => {
  const itemIds = Array.from(new Set(items.map((item) => item.item_id)));
  const { data, error } = await supabase
    .from('menu_items')
    .select(
      `
        *,
        item_options (
          *,
          item_option_values (*)
        )
      `,
    )
    .in('id', itemIds);

  if (error) raiseSupabaseError(error, 'Unable to load menu items for this order.');

  const itemsById = new Map<string, MenuItemRow>();
  ((data ?? []) as MenuItemRow[]).forEach((item) => itemsById.set(item.id, item));

  let subtotal = 0;
  const preparedItems: PreparedItem[] = [];
  const preparedOptions: PreparedOption[] = [];

  items.forEach((line) => {
    const item = itemsById.get(line.item_id);
    if (!item || !item.active) throw new Error('Menu item unavailable.');
    assertMinimumQuantity(item, line.qty);

    const selectedIds = new Set(line.selected_option_value_ids);
    if (selectedIds.size !== line.selected_option_value_ids.length) {
      throw new Error('Choose each option only once.');
    }

    const knownValueIds = new Set(
      (item.item_options ?? []).flatMap((option) =>
        (option.item_option_values ?? []).map((value) => value.id),
      ),
    );
    if (line.selected_option_value_ids.some((id) => !knownValueIds.has(id))) {
      throw new Error('A selected menu option is no longer available.');
    }

    (item.item_options ?? []).forEach((option) => {
      const selections = (option.item_option_values ?? []).filter((value) =>
        selectedIds.has(value.id),
      );
      if (option.required && selections.length === 0) {
        throw new Error(`Option ${option.name} is required.`);
      }
      if (option.type === 'SINGLE' && selections.length > 1) {
        throw new Error(`Option ${option.name} allows a single choice.`);
      }
    });

    const selectedValues = (item.item_options ?? []).flatMap((option) =>
      (option.item_option_values ?? [])
        .filter((value) => selectedIds.has(value.id))
        .map((value) => ({ option, value })),
    );
    const modifierTotal = selectedValues.reduce(
      (sum, { value }) => sum + (value.price_delta_cents ?? 0),
      0,
    );
    const unitPrice = item.price_cents + modifierTotal;
    subtotal += unitPrice * line.qty;

    const orderItemId = randomUUID();
    preparedItems.push({
      id: orderItemId,
      item_id: item.id,
      qty: line.qty,
      unit_price_cents: unitPrice,
      item_name_snapshot: item.name,
    });
    selectedValues.forEach(({ option, value }) => {
      preparedOptions.push({
        id: randomUUID(),
        order_item_id: orderItemId,
        option_value_id: value.id,
        price_delta_cents: value.price_delta_cents ?? 0,
        label_snapshot: `${option.name}: ${value.label}`,
      });
    });
    if (line.notes) {
      preparedOptions.push({
        id: randomUUID(),
        order_item_id: orderItemId,
        option_value_id: null,
        price_delta_cents: 0,
        label_snapshot: `Order Note: ${line.notes}`,
      });
    }
  });

  return { subtotal, preparedItems, preparedOptions };
};

export const editOrder = async (orderId: string, input: EditOrderInput) => {
  const parsed = editOrderSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message || 'Check your order details and try again.',
    );
  }
  const payload = parsed.data;

  await syncOrderEventStatuses(true);
  const order = await loadOrderForCancel(payload.token);
  if (!order || order.id !== orderId || order.event_id !== payload.event_id) {
    throw new OrderEditConflictError();
  }
  if (!doesPickupCodeMatch(order, payload.pickup_code)) {
    throw new Error('Incorrect pickup code.');
  }
  if (!isCancellableStatus(order.status) || !isEventCancellable(order.event)) {
    throw new OrderEditConflictError();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  const { subtotal, preparedItems, preparedOptions } =
    await prepareOrderContents(supabase, payload.items);
  const fee = Math.round(SERVICE_FEE);
  const total = subtotal + fee;

  const { error } = await supabase.rpc('replace_order_contents', {
    p_order_id: order.id,
    p_cancel_token: payload.token,
    p_customer_name: payload.customer_name,
    p_customer_email: payload.customer_email,
    p_customer_phone: payload.customer_phone ?? null,
    p_notes: payload.notes ?? null,
    p_share_with_group: payload.share_with_group,
    p_subtotal_cents: subtotal,
    p_fee_cents: fee,
    p_total_cents: total,
    p_items: preparedItems,
    p_options: preparedOptions,
  });
  if (error) raiseSupabaseError(error, 'Unable to save your changes.');

  try {
    await broadcastKitchenEvent(payload.event_id, {
      orderId: order.id,
      status: order.status,
      updated: true,
    });
  } catch (broadcastError) {
    console.error('[orders] broadcast edited order failed', broadcastError);
  }

  await sendOrderUpdateEmail({
    customerName: payload.customer_name,
    customerEmail: payload.customer_email,
    pickupNote: payload.notes ?? null,
    eventTitle: order.event?.name ?? 'Order',
    eventPickupWindow:
      order.event?.pickup_start && order.event?.pickup_end
        ? formatWindowRange(order.event.pickup_start, order.event.pickup_end)
        : 'Pickup window to be announced',
    pickupLocation: order.event?.pickup_location ?? null,
    subtotalCents: subtotal,
    totalCents: total,
    pickupCode: order.pickup_code ?? payload.pickup_code,
    cancelToken: payload.token,
    lines: preparedItems.map((line) => ({
      name: line.item_name_snapshot,
      quantity: line.qty,
      totalCents: line.unit_price_cents * line.qty,
      modifiers: preparedOptions
        .filter((option) => option.order_item_id === line.id)
        .map((option) => option.label_snapshot),
    })),
  });

  return {
    orderId: order.id,
    pickupCode: order.pickup_code ?? payload.pickup_code,
    subtotal,
    fee,
    total,
  };
};
