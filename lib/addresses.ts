import type { DraftOrder } from "./drafts";
import { supabaseAdmin } from "./supabaseAdmin";

export type SavedAddress = {
  id: string;
  name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
};

export const MAX_SAVED_ADDRESSES = 50;

// Saves an address that already passed checkout's checks. Never throws: a customer's
// address book must not stop them from paying.
export async function saveAddress(userId: string, o: DraftOrder): Promise<void> {
  const { count } = await supabaseAdmin
    .from("saved_addresses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if ((count ?? 0) >= MAX_SAVED_ADDRESSES) return;

  const { error } = await supabaseAdmin.from("saved_addresses").upsert(
    { user_id: userId, name: o.name, line1: o.line1, line2: o.line2, city: o.city, state: o.state, zip: o.zip },
    { onConflict: "user_id,name,line1,line2,zip", ignoreDuplicates: true }
  );
  if (error) console.error("Could not save address", error);
}

export async function listAddresses(userId: string): Promise<SavedAddress[]> {
  const { data, error } = await supabaseAdmin
    .from("saved_addresses")
    .select("id, name, line1, line2, city, state, zip")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(MAX_SAVED_ADDRESSES);
  if (error) throw new Error(`Could not load addresses: ${error.message}`);
  return data ?? [];
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  // Matching on user_id too means one customer can never delete another's address.
  const { error } = await supabaseAdmin.from("saved_addresses").delete().eq("id", id).eq("user_id", userId);
  if (error) throw new Error(`Could not delete address: ${error.message}`);
}
