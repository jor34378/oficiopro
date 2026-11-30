import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV } from '../config/env';

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  if (!ENV.SUPABASE_URL || !ENV.SUPABASE_ANON_KEY) return null;
  return { url: ENV.SUPABASE_URL, anonKey: ENV.SUPABASE_ANON_KEY };
}

export function createSupabaseAnonClient(accessToken?: string): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  return createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });
}

export function createSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg || !ENV.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(cfg.url, ENV.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
