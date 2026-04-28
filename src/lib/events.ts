import { unstable_cache } from 'next/cache';
import {
  getSupabasePublicClient,
  getSupabaseServerClient,
  getSupabaseServiceClient,
  hasSupabaseServiceConfig,
} from './supabaseClient';
import { Database } from './supabase/types';
import { isSchemaCacheError } from './supabase/utils';

export type OrderEvent = Database['public']['Tables']['order_events']['Row'];

const EVENT_STATUS_SYNC_INTERVAL_MS = 5_000;
let lastStatusSync = 0;
let statusSyncPromise: Promise<void> | null = null;

const sortByStartAsc = (a: OrderEvent, b: OrderEvent) =>
  new Date(a.start_at).getTime() - new Date(b.start_at).getTime();

const sortByStartDesc = (a: OrderEvent, b: OrderEvent) =>
  new Date(b.start_at).getTime() - new Date(a.start_at).getTime();

const mapEvents = (rows: OrderEvent[] | null) => (rows ?? []).map((row) => ({
  ...row,
}));

type SupabaseClient =
  | Awaited<ReturnType<typeof getSupabaseServerClient>>
  | ReturnType<typeof getSupabaseServiceClient>
  | ReturnType<typeof getSupabasePublicClient>;

const getServerClient = async (): Promise<SupabaseClient> =>
  getSupabaseServerClient();

const getPublicClient = (): SupabaseClient => getSupabasePublicClient();

export const syncOrderEventStatuses = async (force = false) => {
  if (!hasSupabaseServiceConfig()) {
    // Public Vercel pages can still read events with the anon key. Admin actions
    // require the service key and will show a clear configuration error.
    return;
  }

  if (statusSyncPromise) {
    await statusSyncPromise;
  }

  const now = Date.now();
  if (!force && now - lastStatusSync < EVENT_STATUS_SYNC_INTERVAL_MS) {
    return;
  }

  const run = (async () => {
    try {
      const client = getSupabaseServiceClient();
      const nowIso = new Date().toISOString();

      const { error: closeError } = await client
        .from('order_events')
        .update({ status: 'CLOSED' } as never)
        .lte('end_at', nowIso)
        .neq('status', 'CLOSED');
      if (closeError && !isSchemaCacheError(closeError)) {
        throw closeError;
      }

      const { error: openError } = await client
        .from('order_events')
        .update({ status: 'OPEN' } as never)
        .lte('start_at', nowIso)
        .gt('end_at', nowIso)
        .eq('status', 'UPCOMING');
      if (openError && !isSchemaCacheError(openError)) {
        throw openError;
      }
      lastStatusSync = Date.now();
    } catch (error) {
      lastStatusSync = 0;
      throw error;
    }
  })();

  statusSyncPromise = run;
  try {
    await run;
  } finally {
    if (statusSyncPromise === run) {
      statusSyncPromise = null;
    }
  }
};

export const fetchOpenEvents = async () => {
  await syncOrderEventStatuses();

  const supabase = await getServerClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('order_events')
    .select('*')
    .eq('status', 'OPEN')
    .gte('end_at', nowIso)
    .order('start_at', { ascending: true });

  if (error) {
    if (isSchemaCacheError(error)) return [];
    throw error;
  }
  return mapEvents(data);
};

export const fetchActiveEvents = fetchOpenEvents;

export const fetchUpcomingEvents = async (limit = 6) => {
  await syncOrderEventStatuses();

  const supabase = await getServerClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('order_events')
    .select('*')
    .or(`status.eq.UPCOMING,start_at.gt.${nowIso}`)
    .order('start_at', { ascending: true })
    .limit(limit);

  if (error) {
    if (isSchemaCacheError(error)) return [];
    throw error;
  }
  return mapEvents(data);
};

export const fetchEventById = async (id: string) => {
  await syncOrderEventStatuses();

  const supabase = await getServerClient();
  const { data, error } = await supabase
    .from('order_events')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    if (isSchemaCacheError(error)) {
      throw new Error('order_events table is not initialized.');
    }
    throw error;
  }
  if (!data) {
    throw new Error('Event not found');
  }
  return data as OrderEvent;
};

export const fetchEventByIdService = async (id: string): Promise<OrderEvent | null> => {
  await syncOrderEventStatuses();

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('order_events')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    if (isSchemaCacheError(error)) {
      return null;
    }
    throw error;
  }
  if (!data) {
    return null;
  }
  return data as OrderEvent;
};

export const fetchOpenEventOrNull = async () => {
  const events = await fetchOpenEvents();
  return events.length ? events.sort(sortByStartAsc)[0] : null;
};

export const fetchAllEventsService = async () => {
  await syncOrderEventStatuses();

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('order_events')
    .select('*')
    .order('start_at', { ascending: false });

  if (error) {
    if (isSchemaCacheError(error)) return [];
    throw error;
  }
  return mapEvents(data).sort(sortByStartDesc);
};

const fetchOpenEventsWithClient = async (client: SupabaseClient) => {
  const nowIso = new Date().toISOString();
  const { data, error } = await client
    .from('order_events')
    .select('*')
    .eq('status', 'OPEN')
    .gte('end_at', nowIso)
    .order('start_at', { ascending: true });

  if (error) {
    if (isSchemaCacheError(error)) return [];
    throw error;
  }
  return mapEvents(data);
};

const fetchUpcomingEventsWithClient = async (client: SupabaseClient, limit = 6) => {
  const nowIso = new Date().toISOString();
  const { data, error } = await client
    .from('order_events')
    .select('*')
    .or(`status.eq.UPCOMING,start_at.gt.${nowIso}`)
    .order('start_at', { ascending: true })
    .limit(limit);

  if (error) {
    if (isSchemaCacheError(error)) return [];
    throw error;
  }
  return mapEvents(data);
};

const cachedOpenEvents = unstable_cache(
  async () => {
    await syncOrderEventStatuses();
    return fetchOpenEventsWithClient(getPublicClient());
  },
  ['public-open-events'],
  { revalidate: 10 },
);

export const fetchOpenEventsCached = () => cachedOpenEvents();

export const fetchOpenEventOrNullCached = async () => {
  const events = await fetchOpenEventsCached();
  return events.length ? events.sort(sortByStartAsc)[0] : null;
};

const upcomingCache = new Map<number, () => Promise<OrderEvent[]>>();

export const fetchUpcomingEventsCached = (limit = 6) => {
  if (!upcomingCache.has(limit)) {
    const cachedFn = unstable_cache(
      async () => {
        await syncOrderEventStatuses();
        return fetchUpcomingEventsWithClient(getPublicClient(), limit);
      },
      ['public-upcoming-events', `limit-${limit}`],
      { revalidate: 30 },
    );
    upcomingCache.set(limit, cachedFn);
  }
  return upcomingCache.get(limit)!();
};


export const isOrderWindowOpen = (
  event: Pick<OrderEvent, 'start_at' | 'end_at' | 'status'>,
  at: Date = new Date(),
) => {
  if (event.status !== 'OPEN') return false;
  const now = at.getTime();
  return (
    now >= new Date(event.start_at).getTime() &&
    now <= new Date(event.end_at).getTime()
  );
};

export const isPickupWindowActive = (
  event: Pick<OrderEvent, 'pickup_start' | 'pickup_end'>,
  at: Date = new Date(),
) => {
  const now = at.getTime();
  return (
    now >= new Date(event.pickup_start).getTime() &&
    now <= new Date(event.pickup_end).getTime()
  );
};

