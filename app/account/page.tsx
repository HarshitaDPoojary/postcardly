import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { listAddresses } from "@/lib/addresses";
import { getCustomer } from "@/lib/customer";
import { customerStatus, STATUS_TEXT } from "@/lib/orderStatus";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import SavedAddressList from "./SavedAddressList";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your postcards · Postcardly" };

export default async function AccountPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/login?next=/account");

  const [{ data: orders, error }, addresses] = await Promise.all([
    supabaseAdmin
      .from("orders")
      .select("id, created_at, recipient_name, city, state, lob_status, refunded_at, public_token")
      .eq("user_id", customer.id)
      .order("created_at", { ascending: false })
      .limit(100),
    listAddresses(customer.id).catch((err) => {
      console.error(err);
      return [];
    }),
  ]);
  if (error) console.error("Could not load orders", error);

  return (
    <main className="max-w-3xl mx-auto py-12 px-4">
      <header className="flex items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Your postcards</h1>
          <p className="text-sm text-gray-600 mt-1">Signed in as {customer.email}</p>
        </div>
        <form action="/auth/logout?next=/" method="post">
          <button type="submit" className="text-sm underline text-gray-600">Sign out</button>
        </form>
      </header>

      <section className="mb-10">
        {!orders || orders.length === 0 ? (
          <p className="text-gray-600">
            No postcards yet.{" "}
            <Link href="/" className="underline">Send your first one</Link>.
          </p>
        ) : (
          <ul className="divide-y border rounded-xl bg-white">
            {orders.map((o) => (
              <li key={o.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium">To {o.recipient_name}</div>
                  <div className="text-xs text-gray-500">
                    {o.city}, {o.state} · {new Date(o.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm">{STATUS_TEXT[customerStatus(o.lob_status, o.refunded_at)]}</div>
                  {o.public_token && (
                    <Link href={`/success?order=${o.public_token}`} className="text-xs underline text-blue-700">
                      View
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold mb-3">Saved addresses</h2>
        <SavedAddressList initial={addresses} />
      </section>
    </main>
  );
}
