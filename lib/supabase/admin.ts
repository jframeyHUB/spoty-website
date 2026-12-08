import { createClient } from '@supabase/supabase-js';

// Server-only client with the secret key: bypasses row-level security. Never import this into browser code.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
