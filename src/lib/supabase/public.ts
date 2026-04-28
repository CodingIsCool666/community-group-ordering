import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Database } from './types';

let cached: SupabaseClient<Database> | null = null;

export const createSupabasePublicClient = (): SupabaseClient<Database> => {
  if (!cached) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

    if (!url || !anonKey) {
      throw new Error('Supabase public client requires URL and anon key.');
    }

    cached = createClient<Database>(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return cached;
};
