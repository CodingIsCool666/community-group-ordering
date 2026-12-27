import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getSupabaseServiceClient } from './supabaseClient';
import { Database } from './supabase/types';
import { SERVICE_FEE } from './config';
import { sendOrderConfirmationEmail } from './email';
import { broadcastKitchenEvent } from './realtime';
import { formatWindowRange } from './time';
import { syncOrderEventStatuses } from './events';
import { formatPhoneNumber, normalizePhoneNumber } from './phone';
import { isMissingColumnError } from './supabase/utils';
import { inventoryErrorFromDatabase, ItemQuantityUnavailableError } from './inventory-errors';

type MenuItemRow =
  Database['public']['Tables']['menu_items']['Row'] & {
    item_options: (Database['public']['Tables']['item_options']['Row'] & {
      item_option_values: Database['public']['Tables']['item_option_values']['Row'][];
    })[];
  };

type OrderEventRow = Database['public']['Tables']['order_events']['Row'];

const orderItemSchema = z.object({
  item_id: z.string().uuid(),
  qty: z.number().int().positive().max(2_147_483_647),
  selected_option_value_ids: z.array(z.string().uuid()).default([]),
  notes: z.string().max(280).optional(),
});

const trimOptional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed.length ? trimmed : undefined;
    }
    return value;
  }, schema.optional());

const createOrderSchema = z.object({
  event_id: z.string().uuid(),
  items: z.array(orderItemSchema).min(1, 'Add at least one item to your order.'),
  customer_name: z.string().trim().min(1, 'Enter your name.'),
  customer_email: trimOptional(
    z.string().email('Enter a valid email address.'),
  ),
  customer_phone: z
    .string()
    .trim()
    .refine(
      (value) => normalizePhoneNumber(value).length === 10,
      'Enter a 10-digit phone number.',
    )
    .transform((value) => formatPhoneNumber(value)),
  notes: trimOptional(z.string()),
  allow_duplicate_order: z.boolean().optional().default(false),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export class DuplicateOrderError extends Error {
  constructor() {
    super('Duplicate order detected.');
    this.name = 'DuplicateOrderError';
  }
}

const withinWindow = (event: OrderEventRow, timestamp = new Date()) =>
  new Date(event.start_at) <= timestamp && new Date(event.end_at) > timestamp;

const formatValidationError = (issues: z.ZodIssue[]) => {
  const seen = new Set<string>();
  const messages = issues
    .map((issue) => {
      const path = issue.path.join('.');
      switch (path) {
        case 'customer_name':
          return 'Enter your name.';
        case 'customer_email':
          return 'Enter a valid email address.';
        case 'customer_phone':
          return 'Enter a 10-digit phone number.';
        case 'items':
          return 'Add at least one item to your order.';
        default:
          return issue.message || 'Check your order details and try again.';
      }
    })
    .filter((message) => {
      if (seen.has(message)) return false;
      seen.add(message);
      return true;
    });
  return messages.join(' ');
};

const raiseSupabaseError = (error: unknown, fallback: string) => {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: string }).message).trim();
    if (message) throw new Error(message);
  }
  throw new Error(fallback);
};

const raiseOrderWriteError = (error: unknown, fallback: string): never => {
  const inventoryError = inventoryErrorFromDatabase(error);
  if (inventoryError) throw inventoryError;
  if (error && typeof error === 'object' && 'message' in error && error.message === 'DUPLICATE_ORDER') {
    throw new DuplicateOrderError();
  }
  console.error('[orders] transactional order write failed', error);
  throw new Error(fallback);
};

export const createOrder = async (input: CreateOrderInput) => {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(formatValidationError(parsed.error.issues));
  }
  const payload = parsed.data;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;

  await syncOrderEventStatuses(true);

  const { data: event, error: eventError } = await supabase
    .from('order_events')
    .select('*')
    .eq('id', payload.event_id)
    .single();
  const eventRecord = event as OrderEventRow | null;
  if (eventError || !eventRecord) {
    throw new Error('Event not found.');
  }
  if (eventRecord.status !== 'OPEN' || !withinWindow(eventRecord)) {
    throw new Error('Ordering window is closed for this event.');
  }

  if (!payload.allow_duplicate_order) {
    const { data: existingOrders, error: existingOrdersError } = await supabase
      .from('orders')
      .select('customer_name')
      .eq('event_id', payload.event_id)
      .eq('customer_phone', payload.customer_phone)
      .neq('status', 'CANCELLED')
      .limit(25);
    if (existingOrdersError) {
      raiseSupabaseError(existingOrdersError, 'Unable to validate order.');
    }
    const normalizedName = payload.customer_name.trim().toLowerCase();
    const alreadyOrdered = (existingOrders ?? []).some(
      (order: { customer_name?: string | null }) =>
        order.customer_name?.trim().toLowerCase() === normalizedName,
    );
    if (alreadyOrdered) {
      throw new DuplicateOrderError();
    }
  }

  const itemIds = payload.items.map((item) => item.item_id);
  const { data: itemRows, error: itemsError } = await supabase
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
  if (itemsError) raiseSupabaseError(itemsError, 'Unable to load menu items for this order.');

  const itemsById = new Map<string, MenuItemRow>();
  ((itemRows ?? []) as MenuItemRow[]).forEach((record) => {
    itemsById.set(record.id, record);
  });

  let subtotal = 0;
  const orderItemInserts: Database['public']['Tables']['order_items']['Insert'][] =
    [];
  const orderItemOptionInserts: Database['public']['Tables']['order_item_options']['Insert'][] =
    [];

  payload.items.forEach((line) => {
    const item = itemsById.get(line.item_id);
    if (!item || !item.active) {
      throw new ItemQuantityUnavailableError(line.item_id);
    }
    if (new Set(line.selected_option_value_ids).size !== line.selected_option_value_ids.length ||
      line.selected_option_value_ids.some((valueId) => !item.item_options?.some((option) =>
        option.item_option_values?.some((value) => value.id === valueId)))) {
      throw new Error('One or more selected options are unavailable. Please update your cart.');
    }
    item.item_options?.forEach((option) => {
      const selections = line.selected_option_value_ids.filter((valueId) =>
        option.item_option_values?.some((val) => val.id === valueId),
      );
      if (option.required && selections.length === 0) {
        throw new Error(`Option ${option.name} is required.`);
      }
      if (option.type === 'SINGLE' && selections.length > 1) {
        throw new Error(`Option ${option.name} allows a single choice.`);
      }
    });

    const modifierTotal = line.selected_option_value_ids.reduce((sum, valueId) => {
      const option = item.item_options?.find((opt) =>
        opt.item_option_values?.some((val) => val.id === valueId),
      );
      const value = option?.item_option_values?.find((val) => val.id === valueId);
      return sum + (value?.price_delta_cents ?? 0);
    }, 0);

    const unitPrice = item.price_cents + modifierTotal;
    const lineSubtotal = unitPrice * line.qty;
    subtotal += lineSubtotal;

    const orderItemId = randomUUID();
    orderItemInserts.push({
      id: orderItemId,
      order_id: '', // placeholder
      item_id: item.id,
      qty: line.qty,
      unit_price_cents: unitPrice,
      item_name_snapshot: item.name,
    });

    line.selected_option_value_ids.forEach((valueId) => {
      const option = item.item_options?.find((opt) =>
        opt.item_option_values?.some((val) => val.id === valueId),
      );
      const value = option?.item_option_values?.find((val) => val.id === valueId);
      if (!option || !value) return;
      orderItemOptionInserts.push({
        id: randomUUID(),
        order_item_id: orderItemId,
        option_value_id: valueId,
        price_delta_cents: value.price_delta_cents ?? 0,
        label_snapshot: `${option.name}: ${value.label}`,
      });
    });
    
    if (line.notes) {
      orderItemOptionInserts.push({
        id: randomUUID(),
        order_item_id: orderItemId,
        option_value_id: null,
        price_delta_cents: 0,
        label_snapshot: `Order Note: ${line.notes}`,
      });
    }
  });

  const fee = Math.round(SERVICE_FEE);
  const total = subtotal + fee;

  const orderNote = payload.notes ?? null;
  const orderId = randomUUID();
  const cancelToken = randomUUID();
  const orderItemsWithId = orderItemInserts.map((item) => ({
    ...item,
    order_id: orderId,
  }));
  const orderInsert: Database['public']['Tables']['orders']['Insert'] = {
    id: orderId,
    event_id: payload.event_id,
    customer_name: payload.customer_name,
    customer_email: payload.customer_email ?? '',
    customer_phone: payload.customer_phone,
    notes: orderNote,
    subtotal_cents: subtotal,
    fee_cents: fee,
    total_cents: total,
    cancel_token: cancelToken,
  };
  const { data: savedOrder, error: saveError } = await supabase.rpc('create_order_with_inventory', {
    p_order: orderInsert,
    p_items: orderItemsWithId,
    p_options: orderItemOptionInserts,
    p_allow_duplicate_order: payload.allow_duplicate_order,
  });
  if (saveError) {
    raiseOrderWriteError(saveError, 'Unable to save your order. Please try again.');
  }
  if (savedOrder?.order_id !== orderId || typeof savedOrder?.pickup_code !== 'string') {
    throw new Error('Unable to save your order. Please try again.');
  }
  const pickupCode = savedOrder.pickup_code;

  try {
    await broadcastKitchenEvent(payload.event_id, {
      orderId,
      status: 'PENDING',
    });
  } catch (error) {
    console.error('[orders] broadcast new order failed', error);
  }

  const orderPickupWindow = formatWindowRange(
    eventRecord.pickup_start,
    eventRecord.pickup_end,
  );

  try {
    await sendOrderConfirmationEmail({
      customerName: payload.customer_name,
      customerEmail: payload.customer_email ?? '',
      pickupNote: orderNote,
      eventTitle: eventRecord.name,
      eventPickupWindow: orderPickupWindow,
      pickupLocation: eventRecord.pickup_location ?? null,
      subtotalCents: subtotal,
      totalCents: total,
      pickupCode,
      cancelToken,
      lines: orderItemsWithId.map((line) => ({
        name: line.item_name_snapshot,
        quantity: line.qty ?? 0,
        totalCents: line.unit_price_cents * (line.qty ?? 0),
        modifiers: orderItemOptionInserts
          .filter((option) => option.order_item_id === line.id)
          .map((option) => option.label_snapshot),
      })),
    });
  } catch (error) {
    // The transaction has committed. Retrying checkout would create another order.
    console.error('[orders] confirmation email failed', error);
  }

  return {
    orderId,
    pickupCode,
    subtotal,
    fee,
    total,
  };
};

export type OrderWithItems =
  Database['public']['Tables']['orders']['Row'] & {
    order_items: (Database['public']['Tables']['order_items']['Row'] & {
      order_item_options: Database['public']['Tables']['order_item_options']['Row'][];
    })[];
  };

export const fetchOrdersForEvent = async (eventId: string) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      *,
      order_items (
        *,
        order_item_options (*)
      )
    `,
    )
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as OrderWithItems[];
};

export const fetchMenuItemNicknamesForOrders = async (orders: OrderWithItems[]) => {
  const itemIds = Array.from(
    new Set(
      orders
        .flatMap((order) => order.order_items.map((item) => item.item_id))
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (!itemIds.length) {
    return {} as Record<string, string>;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  const { data, error } = await supabase
    .from('menu_items')
    .select('id, nickname')
    .in('id', itemIds);
  if (error) {
    if (isMissingColumnError(error, 'nickname')) {
      return {};
    }
    throw error;
  }

  const nicknames: Record<string, string> = {};
  (data ?? []).forEach((item: { id?: string; nickname?: string | null }) => {
    const id = item.id ?? '';
    const nickname = item.nickname?.trim() ?? '';
    if (id && nickname) {
      nicknames[id] = nickname;
    }
  });

  return nicknames;
};

export const summarizeOrders = (orders: OrderWithItems[]) => {
  const itemCounts: Record<string, { name: string; count: number }> = {};
  const optionCounts: Record<string, { label: string; count: number }> = {};

  orders.forEach((order) => {
    if (order.status === 'CANCELLED') return;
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

export const updateOrderStatus = async (
  orderId: string,
  updates: {
    status?: Database['public']['Tables']['orders']['Row']['status'];
    paid?: boolean;
  },
) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  if (!updates.status && typeof updates.paid !== 'boolean') {
    return;
  }
  const { data, error } = await supabase.rpc('update_order_with_inventory', {
    p_order_id: orderId,
    p_status: updates.status ?? null,
    p_paid: updates.paid ?? null,
  });
  if (error) raiseOrderWriteError(error, 'Unable to update status.');

  try {
    await broadcastKitchenEvent(data?.event_id ?? '', {
      orderId,
      status: updates.status,
      paid: updates.paid,
    });
  } catch (error) {
    console.error('[orders] broadcast order update failed', error);
  }
};


