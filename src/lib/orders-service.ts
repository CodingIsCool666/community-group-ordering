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

type MenuItemRow =
  Database['public']['Tables']['menu_items']['Row'] & {
    item_options: (Database['public']['Tables']['item_options']['Row'] & {
      item_option_values: Database['public']['Tables']['item_option_values']['Row'][];
    })[];
  };

type OrderEventRow = Database['public']['Tables']['order_events']['Row'];

const orderItemSchema = z.object({
  item_id: z.string().uuid(),
  qty: z.number().int().positive(),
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
  new Date(event.start_at) <= timestamp && new Date(event.end_at) >= timestamp;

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

const PICKUP_CODE_LENGTH = 3;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getNextPickupCodeForEvent = async (supabase: any, eventId: string) => {
  const { data, error } = await supabase
    .from('orders')
    .select('pickup_code')
    .not('pickup_code', 'is', null)
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    raiseSupabaseError(error, 'Unable to generate pickup code.');
  }

  const highest = (data ?? []).reduce((max: number, record: { pickup_code: string | null }) => {
    if (!record?.pickup_code) return max;
    const parsed = Number.parseInt(record.pickup_code, 10);
    if (Number.isFinite(parsed) && parsed > max) {
      return parsed;
    }
    return max;
  }, 0);

  const nextNumber = highest + 1;
  return String(nextNumber).padStart(PICKUP_CODE_LENGTH, '0');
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
      throw new Error('Menu item unavailable.');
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
  let pickupCode = '';
  let orderInserted = false;

  for (let attempt = 0; attempt < 10 && !orderInserted; attempt += 1) {
    pickupCode = await getNextPickupCodeForEvent(supabase, payload.event_id);
    const orderInsert: Database['public']['Tables']['orders']['Insert'] = {
      id: orderId,
      event_id: payload.event_id,
      customer_name: payload.customer_name,
      customer_email: payload.customer_email ?? '',
      customer_phone: payload.customer_phone,
      notes: orderNote,
      status: 'PENDING',
      subtotal_cents: subtotal,
      fee_cents: fee,
      total_cents: total,
      pickup_eta: null,
      pickup_code: pickupCode,
      cancel_token: cancelToken,
    };

    const { error: insertOrderError } = await supabase
      .from('orders')
      .insert(orderInsert);
    if (!insertOrderError) {
      orderInserted = true;
    } else if (
      insertOrderError.message?.toLowerCase().includes('duplicate') ||
      insertOrderError.message?.toLowerCase().includes('unique')
    ) {
      continue;
    } else {
      raiseSupabaseError(insertOrderError, 'Unable to save your order.');
    }
  }

  if (!orderInserted) {
    throw new Error('Unable to save your order. Please try again.');
  }

  const orderItemsWithId = orderItemInserts.map((item) => ({
    ...item,
    order_id: orderId,
  }));

  const cleanupOrder = async () => {
    try {
      const orderItemIds = orderItemsWithId.map((item) => item.id);
      if (orderItemIds.length) {
        await supabase
          .from('order_item_options')
          .delete()
          .in('order_item_id', orderItemIds);
      }
      await supabase.from('order_items').delete().eq('order_id', orderId);
      await supabase.from('orders').delete().eq('id', orderId);
    } catch (cleanupError) {
      console.error('Failed to rollback order after partial insert', cleanupError);
    }
  };

  const { error: orderItemError } = await supabase
    .from('order_items')
    .insert(orderItemsWithId);
  if (orderItemError) {
    await cleanupOrder();
    raiseSupabaseError(orderItemError, 'Unable to save your order items.');
  }

  if (orderItemOptionInserts.length) {
    const optionsPayload = orderItemOptionInserts.map((option) => ({
      ...option,
      order_item_id: orderItemsWithId.find(
        (line) => line.id === option.order_item_id,
      )?.id,
    }));
    const { error: optionsError } = await supabase
      .from('order_item_options')
      .insert(optionsPayload);
    if (optionsError) {
      await cleanupOrder();
      raiseSupabaseError(optionsError, 'Unable to save your order modifiers.');
    }
  }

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
  const payload: { status?: string; paid_at?: string | null } = {};
  if (updates.status) {
    payload.status = updates.status;
  }
  if (typeof updates.paid === 'boolean') {
    payload.paid_at = updates.paid ? new Date().toISOString() : null;
  }
  if (!Object.keys(payload).length) {
    return;
  }
  const { data, error } = await supabase
    .from('orders')
    .update(payload)
    .eq('id', orderId)
    .select('event_id')
    .single();
  if (error) throw error;

  await broadcastKitchenEvent(data?.event_id ?? '', {
    orderId,
    status: updates.status,
    paid: updates.paid,
  });
};


