import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Database } from './types';

let cached: SupabaseClient<Database> | null = null;

export const hasSupabaseServiceConfig = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );

export const createSupabaseServiceClient = (): SupabaseClient<Database> => {
  if (!cached) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (!url || !serviceKey) {
      throw new Error('Supabase service client requires URL and service role key.');
    }

    cached = createClient<Database>(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return cached;
};
