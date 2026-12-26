import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-only client with the service role key: bypasses row level security, never send it to a browser.
// Created on first use, so importing this file (in a build or a test) does not need the secrets.
let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_, prop) {
    const value = Reflect.get(getClient(), prop);
    return typeof value === "function" ? value.bind(getClient()) : value;
  },
});
