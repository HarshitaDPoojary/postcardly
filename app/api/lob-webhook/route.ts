import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const WEBHOOK_SECRET = process.env.LOB_WEBHOOK_SECRET!;

export async function POST(req: Request) {
  const rawBody = await req.text();
  const timestamp = req.headers.get("Lob-Signature-Timestamp") || "";
  const signatureHeader = req.headers.get("Lob-Signature") || "";

  // if (
  //   !WEBHOOK_SECRET ||
  //   !timestamp ||
  //   !signatureHeader ||
  //   !verifyLobSignature(rawBody, timestamp, signatureHeader, WEBHOOK_SECRET)
  // ) {
  //   console.error("Invalid Lob webhook signature");
  //   return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  // }

  const event = JSON.parse(rawBody);
  const eventType: string = event.type;
  const postcard = event.data || event.resource || {};
  const lobPostcardId: string = postcard.id;

  if (!lobPostcardId) {
    console.error("No postcard id in Lob webhook");
    return NextResponse.json({ ok: true });
  }

  const mappedStatus = mapLobEventToStatus(eventType);

  const trackingId =
    postcard.tracking_events?.[0]?.id ||
    postcard.tracking_id ||
    null;

  const { error } = await supabaseAdmin
    .from("orders")
    .update({
      lob_status: mappedStatus,
      lob_last_event: eventType,
      lob_last_event_at: new Date().toISOString(),
      lob_tracking_id: trackingId,
    })
    .eq("lob_postcard_id", lobPostcardId);

  if (error) {
    console.error("Error updating order from Lob webhook", error);
  }

  return NextResponse.json({ ok: true });
}

function verifyLobSignature(
  body: string,
  timestamp: string,
  signatureHeader: string,
  secret: string
): boolean {
  const input = `${timestamp}.${body}`;
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(input);
  const expected = hmac.digest("hex");

  return signatureHeader
    .split(",")
    .some((sig) => safeEqual(sig.trim(), expected));
}

function safeEqual(a: string, b: string): 

boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function mapLobEventToStatus(eventType: string): string {
  const t = eventType.toLowerCase();
  if (t.includes("delivered")) return "delivered";
  if (t.includes("processed_for_delivery")) return "processed_for_delivery";
  if (t.includes("in_transit")) return "in_transit";
  if (t.includes("mailed")) return "mailed";
  if (t.includes("returned")) return "returned";
  if (t.includes("failed") || t.includes("undeliverable")) return "failed";
  return "unknown";
}
