import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient as createPlain } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { SUPABASE_URL, SUPABASE_ANON, SUPABASE_SERVICE } from '../env';

/** Supabase client acting as the signed-in user (RLS enforced). */
export async function createClient() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* called from a Server Component — middleware refreshes the session */
        }
      },
    },
  });
}

/** Service-role client. Bypasses RLS — use only after an explicit permission check. */
export function createAdmin() {
  return createPlain(SUPABASE_URL, SUPABASE_SERVICE(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
