import { createSupabaseServer } from "./supabase/server";
import { supabaseAdmin } from "./supabaseAdmin";

// The signed-in admin's email, or null. Being signed in is not enough:
// the email must also be in the `admins` table (see migration_phase2.sql).
export async function getAdminEmail(): Promise<string | null> {
  const { data } = await createSupabaseServer().auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) return null;
  const { data: row, error } = await supabaseAdmin
    .from("admins")
    .select("email")
    .eq("email", email)
    .maybeSingle();
  if (error) console.error("Could not check admin", error);
  return row ? email : null;
}
