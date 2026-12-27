import { createClient } from '@supabase/supabase-js';
import type { Database } from './supabase/types';

type SupabaseClient = ReturnType<typeof createClient<Database>>;

let realtimeClient: SupabaseClient | null = null;

const getRealtimeClient = (): SupabaseClient => {
  if (!realtimeClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      throw new Error('Supabase realtime requires service role credentials.');
    }
    realtimeClient = createClient<Database>(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return realtimeClient;
};

export const broadcastKitchenEvent = async (
  eventKey: string,
  payload: Record<string, unknown>,
) => {
  const client = getRealtimeClient();
  const channel = client.channel(`kitchen:${eventKey}`, {
    config: {
      broadcast: { ack: true },
    },
  });

  await new Promise<void>((resolve, reject) => {
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        reject(new Error(`Realtime channel ${status}`));
      }
    });
  });

  const response = await channel.send({
    type: 'broadcast',
    event: 'orders',
    payload,
  });

  if (response !== 'ok') {
    throw new Error('Failed to broadcast kitchen update.');
  }

  await channel.unsubscribe();
};
