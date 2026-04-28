import { createSupabaseBrowserClient } from './supabase/browser';
import { createSupabasePublicClient } from './supabase/public';
import { createSupabaseServerClient } from './supabase/server';
import {
  createSupabaseServiceClient,
  hasSupabaseServiceConfig,
} from './supabase/service';

export const getSupabaseBrowserClient = createSupabaseBrowserClient;
export const getSupabasePublicClient = createSupabasePublicClient;
export const getSupabaseServerClient = createSupabaseServerClient;
export const getSupabaseServiceClient = createSupabaseServiceClient;
export { hasSupabaseServiceConfig };
