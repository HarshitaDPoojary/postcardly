import { NextResponse } from "next/server";
import Stripe from "stripe";
import { decryptField } from "@/lib/crypto";
import { isPublicToken, openDraft } from "@/lib/drafts";
import { customerStatus } from "@/lib/orderStatus";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

const noStore = { "Cache-Control": "no-store" };
const notFound = () => NextResponse.json({ error: "Order not found" }, { status: 404, headers: noStore });

// The customer's private view of one order. The token in the URL is the only key,
// so this returns just what the success page shows: no street address, no ids.
export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!isPublicToken(params.token)) return notFound();

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select(
      "recipient_name, city, state, photo_url, message_ciphertext, message_iv, message_auth_tag, signature_ciphertext, signature_iv, signature_auth_tag, font_family, lob_status, refunded_at, created_at"
    )
    .eq("public_token", params.token)
    .maybeSingle();
  if (error) {
    console.error("Could not load order", error);
    return NextResponse.json({ error: "Could not load order" }, { status: 500, headers: noStore });
  }

  if (order) {
    return NextResponse.json(
      {
        status: customerStatus(order.lob_status, order.refunded_at),
        name: order.recipient_name,
        city: order.city,
        state: order.state,
        photoUrl: order.photo_url,
        message: decryptField(order.message_ciphertext, order.message_iv, order.message_auth_tag),
        signature: order.signature_ciphertext
          ? decryptField(order.signature_ciphertext, order.signature_iv, order.signature_auth_tag)
          : "",
        font: order.font_family,
        orderedAt: order.created_at,
      },
      { headers: noStore }
    );
  }

  // No order yet: the payment webhook may still be on its way.
  const { data: draft } = await supabaseAdmin
    .from("drafts")
    .select("payload_ciphertext, payload_iv, payload_auth_tag, stripe_session_id, created_at")
    .eq("public_token", params.token)
    .maybeSingle();
  if (!draft) return notFound();

  let paid = false;
  if (draft.stripe_session_id) {
    try {
      const session = await stripe.checkout.sessions.retrieve(draft.stripe_session_id);
      paid = session.payment_status === "paid";
    } catch (err) {
      console.error("Could not check payment", err);
    }
  }
  const d = openDraft(draft);
  return NextResponse.json(
    {
      status: paid ? "processing" : "awaiting_payment",
      name: d.name,
      city: d.city,
      state: d.state,
      photoUrl: d.photoUrl,
      message: d.message,
      signature: d.signature,
      font: d.font,
      orderedAt: draft.created_at,
    },
    { headers: noStore }
  );
}
