import { redirect } from "next/navigation";
import { getAdminEmail } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const adminEmail = await getAdminEmail();
  if (!adminEmail) redirect("/admin/login");

  // Escape LIKE wildcards so a search for "100%" is literal.
  const q = (searchParams.q || "").trim().slice(0, 100);
  const pattern = q.replace(/[\\%_]/g, (c) => `\\${c}`);

  let query = supabaseAdmin
    .from("orders")
    .select(
      `
      id,
      created_at,
      recipient_name,
      address_line1,
      address_line2,
      city,
      state,
      zip,
      amount_cents,
      currency,
      lob_status,
      lob_postcard_id,
      photo_url
    `
    )
    .order("created_at", { ascending: false })
    .limit(50);

  if (q) {
    query = query.ilike("recipient_name", `%${pattern}%`);
  }

  const { data: orders, error } = await query;
  if (error) {
    console.error("Error loading orders", error);
  }

  return (
    <main className="max-w-6xl mx-auto py-10 px-4">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold">Postcard Orders</h1>
          <form action="/auth/logout?next=/admin/login" method="post" className="text-xs text-gray-500 mt-1">
            Signed in as {adminEmail} ·{" "}
            <button type="submit" className="underline">Sign out</button>
          </form>
        </div>

        <form className="flex gap-2 items-center" action="/admin" method="get">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by recipient name..."
            className="border rounded-lg px-3 py-2 text-sm w-56"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold"
          >
            Search
          </button>
        </form>
      </header>

      {!orders || orders.length === 0 ? (
        <p className="text-gray-600">
          {q
            ? "No orders found for that recipient."
            : "No orders yet. Try sending a test postcard."}
        </p>
      ) : (
        <div className="overflow-x-auto border rounded-xl bg-white">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b bg-gray-50 text-left">
                <th className="p-3">Photo</th>
                <th className="p-3">Date</th>
                <th className="p-3">Recipient</th>
                <th className="p-3">Address</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Lob Status</th>
                <th className="p-3">Lob ID</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o: any) => (
                <tr
                  key={o.id}
                  className="border-b last:border-0 hover:bg-gray-50 align-top"
                >
                  <td className="p-3">
                    {typeof o.photo_url === "string" && o.photo_url.startsWith("https://res.cloudinary.com/") ? (
                      <a href={o.photo_url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={o.photo_url} alt="" className="w-20 h-14 object-cover rounded" />
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap text-xs text-gray-700">
                    {new Date(o.created_at).toLocaleString()}
                  </td>
                  <td className="p-3 text-sm">
                    <div className="font-medium">
                      {o.recipient_name || "—"}
                    </div>
                  </td>
                  <td className="p-3 text-xs text-gray-700">
                    {o.address_line1 && (
                      <>
                        {o.address_line1}
                        {o.address_line2 && <>, {o.address_line2}</>}
                        <br />
                      </>
                    )}
                    {(o.city || o.state || o.zip) && (
                      <>
                        {o.city}, {o.state} {o.zip}
                      </>
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap text-xs">
                    {typeof o.amount_cents === "number"
                      ? `${(o.amount_cents / 100).toFixed(2)} ${
                          (o.currency || "usd").toUpperCase()
                        }`
                      : "—"}
                  </td>
                  <td className="p-3 whitespace-nowrap text-xs">
                    <StatusPill status={o.lob_status} />
                  </td>
                  <td
                    className="p-3 text-xs max-w-xs truncate"
                    title={o.lob_postcard_id || ""}
                  >
                    {o.lob_postcard_id || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function StatusPill({ status }: { status?: string | null }) {
  const s = (status || "unknown").toLowerCase();
  let bg = "bg-gray-200 text-gray-800";

  if (["created", "mailed", "in_transit", "in_local_area", "processed_for_delivery"].includes(s)) {
    bg = "bg-blue-100 text-blue-800";
  } else if (s === "delivered") {
    bg = "bg-green-100 text-green-800";
  } else if (["retrying", "needs_review"].includes(s)) {
    bg = "bg-yellow-100 text-yellow-800";
  } else if (["failed", "returned"].includes(s)) {
    bg = "bg-red-100 text-red-800";
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${bg}`}
    >
      {s.replace(/_/g, " ")}
    </span>
  );
}
