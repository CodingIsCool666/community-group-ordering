import {
  buildPublicGroupActivity,
  createEmptyGroupActivity,
  type GroupActivitySourceOrder,
  type PublicGroupActivity,
} from './group-activity';
import { syncOrderEventStatuses } from './events';
import { getSupabaseServiceClient } from './supabaseClient';

const ACTIVITY_QUERY_PAGE_SIZE = 250;
const MAX_PUBLIC_SHARED_ORDERS = 100;
const AGGREGATE_ORDER_COLUMNS = `
  status,
  cancelled_at,
  order_items (
    item_id,
    item_name_snapshot,
    qty
  )
`;
const SHARED_ORDER_COLUMNS = `
  customer_name,
  status,
  cancelled_at,
  created_at,
  order_items (
    item_id,
    item_name_snapshot,
    qty
  )
`;

type ActivityEventRow = {
  id: string;
  name: string;
};

type QueryError = {
  code?: string;
  message?: string;
};

type ActivityOrderRow = {
  customer_name?: unknown;
  status?: unknown;
  cancelled_at?: unknown;
  created_at?: unknown;
  order_items?: unknown;
};

type ActivityItemRow = {
  item_id?: unknown;
  item_name_snapshot?: unknown;
  qty?: unknown;
};

export class GroupActivityEventUnavailableError extends Error {
  constructor() {
    super('Event is not open for ordering.');
    this.name = 'GroupActivityEventUnavailableError';
  }
}

export const createEmptyPublicGroupActivity = (
  eventId: string,
  eventName: string,
) => createEmptyGroupActivity({ id: eventId, name: eventName });

const isMissingShareWithGroupColumn = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;
  const { code = '', message = '' } = error as QueryError;
  const normalizedMessage = message.toLowerCase();
  return (
    normalizedMessage.includes('share_with_group') &&
    (code === 'PGRST204' ||
      code === '42703' ||
      normalizedMessage.includes('column') ||
      normalizedMessage.includes('schema cache'))
  );
};

const mapActivityOrder = (
  row: ActivityOrderRow,
  shareWithGroup: boolean,
): GroupActivitySourceOrder => {
  const items = Array.isArray(row.order_items)
    ? (row.order_items as ActivityItemRow[])
    : [];

  return {
    customer_name:
      shareWithGroup && typeof row.customer_name === 'string'
        ? row.customer_name
        : '',
    share_with_group: shareWithGroup,
    status: typeof row.status === 'string' ? row.status : '',
    cancelled_at:
      typeof row.cancelled_at === 'string' ? row.cancelled_at : null,
    created_at:
      typeof row.created_at === 'string' ? row.created_at : undefined,
    order_items: items.map((item) => ({
      item_id: typeof item.item_id === 'string' ? item.item_id : null,
      item_name_snapshot:
        typeof item.item_name_snapshot === 'string'
          ? item.item_name_snapshot
          : '',
      qty: typeof item.qty === 'number' ? item.qty : 0,
    })),
  };
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fetchAggregateOrders = async (supabase: any, eventId: string) => {
  const rows: ActivityOrderRow[] = [];

  for (let offset = 0; ; offset += ACTIVITY_QUERY_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('orders')
      .select(AGGREGATE_ORDER_COLUMNS)
      .eq('event_id', eventId)
      .not('status', 'in', '("CANCELLED","VOID","REFUNDED")')
      .is('cancelled_at', null)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + ACTIVITY_QUERY_PAGE_SIZE - 1);

    if (error) throw error;
    const page = Array.isArray(data) ? (data as ActivityOrderRow[]) : [];
    rows.push(...page);
    if (page.length < ACTIVITY_QUERY_PAGE_SIZE) break;
  }

  return rows;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fetchSharedOrders = async (supabase: any, eventId: string) =>
  supabase
    .from('orders')
    .select(SHARED_ORDER_COLUMNS, { count: 'exact' })
    .eq('event_id', eventId)
    .eq('share_with_group', true)
    .not('status', 'in', '("CANCELLED","VOID","REFUNDED")')
    .is('cancelled_at', null)
    .order('created_at', { ascending: false })
    .limit(MAX_PUBLIC_SHARED_ORDERS);

export const fetchPublicGroupActivityForEvent = async (
  eventId: string,
): Promise<PublicGroupActivity> => {
  await syncOrderEventStatuses();

  // The service-role client is deliberately kept server-side. The public API
  // receives only the transformed activity shape from this module.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = getSupabaseServiceClient() as any;
  const nowIso = new Date().toISOString();
  const { data: eventData, error: eventError } = await supabase
    .from('order_events')
    .select('id, name')
    .eq('id', eventId)
    .eq('status', 'OPEN')
    .lte('start_at', nowIso)
    .gte('end_at', nowIso)
    .maybeSingle();

  if (eventError) throw eventError;
  if (!eventData) throw new GroupActivityEventUnavailableError();
  const event = eventData as ActivityEventRow;

  const aggregateOrdersPromise = fetchAggregateOrders(supabase, eventId);
  const sharedOrdersResultPromise = fetchSharedOrders(supabase, eventId);
  const [aggregateRows, sharedResult] = await Promise.all([
    aggregateOrdersPromise,
    sharedOrdersResultPromise,
  ]);

  const aggregateActivity = buildPublicGroupActivity(
    event,
    aggregateRows.map((row) => mapActivityOrder(row, false)),
  );

  if (sharedResult.error) {
    if (isMissingShareWithGroupColumn(sharedResult.error)) {
      return aggregateActivity;
    }
    throw sharedResult.error;
  }

  const sharedRows = Array.isArray(sharedResult.data)
    ? (sharedResult.data as ActivityOrderRow[])
    : [];
  const sharedActivity = buildPublicGroupActivity(
    event,
    sharedRows.map((row) => mapActivityOrder(row, true)),
  );

  return {
    ...aggregateActivity,
    sharedOrderCount:
      typeof sharedResult.count === 'number'
        ? sharedResult.count
        : sharedActivity.sharedOrderCount,
    orders: sharedActivity.orders,
  };
};
