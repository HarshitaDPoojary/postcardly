import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Supabase client acting as the signed-in visitor (anon key + their session cookie).
// Use in server components and route handlers. For data access as the server, use lib/supabaseAdmin.
export function createSupabaseServer() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(toSet) {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server components cannot set cookies; middleware refreshes the session instead.
          }
        },
      },
    }
  );
}
