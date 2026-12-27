import { createSupabaseBrowserClient } from './supabase/browser';
import { createSupabaseServerClient } from './supabase/server';
import { createSupabaseServiceClient } from './supabase/service';

export const getSupabaseBrowserClient = createSupabaseBrowserClient;
export const getSupabaseServerClient = createSupabaseServerClient;
export const getSupabaseServiceClient = createSupabaseServiceClient;
