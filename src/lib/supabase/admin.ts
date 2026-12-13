import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

// Service-role client: bypasses RLS. Server only. Every query MUST filter by the verified owner.
// Created on first use (not at import), so `next build` works even where env vars are not set.
let client: SupabaseClient<Database> | null = null;

function getAdmin(): SupabaseClient<Database> {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Supabase server env vars are missing');
    client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client;
}

export const admin = new Proxy({} as SupabaseClient<Database>, {
  get(_target, prop) {
    const real = getAdmin();
    const value = Reflect.get(real, prop, real);
    return typeof value === 'function' ? value.bind(real) : value;
  },
});
