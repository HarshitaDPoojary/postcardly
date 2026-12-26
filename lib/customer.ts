import { createSupabaseServer } from "./supabase/server";
import { supabaseAdmin } from "./supabaseAdmin";

export type Customer = { id: string; email: string };

// The signed-in visitor, if any. Safe to call when Supabase Auth is not configured.
export async function getCustomer(): Promise<Customer | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  try {
    const { data } = await createSupabaseServer().auth.getUser();
    const user = data.user;
    return user?.email ? { id: user.id, email: user.email.toLowerCase() } : null;
  } catch (err) {
    console.error("Could not read session", err);
    return null;
  }
}

// Gives a customer the guest orders paid with their email. Supabase only signs someone in
// after they open a link sent to that address (or Google confirms it), so the email is proven.
export async function linkGuestOrders(customer: Customer): Promise<void> {
  const { error } = await supabaseAdmin
    .from("orders")
    .update({ user_id: customer.id })
    .is("user_id", null)
    .ilike("customer_email", customer.email.replace(/[\\%_]/g, (c) => `\\${c}`));
  if (error) console.error("Could not link guest orders", error);
}
