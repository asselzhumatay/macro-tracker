import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

/**
 * Supabase client with the secret key, which bypasses RLS. Server-only: it is
 * used from server actions, and neither variable is NEXT_PUBLIC_, so the key
 * never reaches the browser. Version 1 has no sign-in, so all data is shared.
 */
export function createSecretClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
