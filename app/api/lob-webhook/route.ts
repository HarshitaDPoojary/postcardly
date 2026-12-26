import { NextResponse } from "next/server";
import { sendOrderEmail } from "@/lib/email";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { readLobEvent, verifyLobSignature } from "@/lib/lobWebhook";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const valid = verifyLobSignature(
    rawBody,
    req.headers.get("lob-signature-timestamp") || "",
    req.headers.get("lob-signature") || "",
    process.env.LOB_WEBHOOK_SECRET || ""
  );
  if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });

  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const update = readLobEvent(event);
  if (!update) return NextResponse.json({ ok: true, ignored: true });

  // Changing the row only if it has an earlier status keeps late webhooks from moving it backwards.
  const { data, error } = await supabaseAdmin
    .from("orders")
    .update({
      lob_status: update.status,
      lob_last_event: update.eventType,
      lob_last_event_at: new Date().toISOString(),
    })
    .eq("lob_postcard_id", update.postcardId)
    .in("lob_status", update.replaces)
    .select("id");
  if (error) {
    console.error("Error updating order from Lob webhook", error);
    return NextResponse.json({ error: "Not saved" }, { status: 500 });
  }
  if (data.length > 0) {
    const kind = update.status === "delivered" ? "delivered" : update.status === "returned" ? "returned" : null;
    if (kind) for (const row of data) await sendOrderEmail(row.id, kind);
    return NextResponse.json({ ok: true });
  }

  // Nothing changed: either this webhook is old news, or the order is not linked yet.
  const existing = await supabaseAdmin
    .from("orders")
    .select("id")
    .eq("lob_postcard_id", update.postcardId)
    .limit(1);
  if (existing.error || existing.data.length === 0) {
    console.error("No order found for Lob postcard", update.postcardId);
    return NextResponse.json({ error: "Order not found" }, { status: 503 });
  }
  return NextResponse.json({ ok: true, stale: true });
}
