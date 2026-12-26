import { NextResponse } from "next/server";
import Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encryptField, decryptField } from "@/lib/crypto";
import { openDraft } from "@/lib/drafts";
import { sendOrderEmail } from "@/lib/email";
import { fulfillOrder } from "@/lib/fulfillment";
import { buildBackHtml, createPostcard } from "@/lib/lob";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature") || "";
  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    console.error("Stripe webhook signature verification failed", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === "paid") {
        const outcome = await fulfill(session);
        console.log("Order processed", { event: event.id, outcome });
      }
    } else if (event.type === "charge.refunded") {
      await recordRefund(event.data.object as Stripe.Charge);
    }
  } catch (err) {
    // Not answering 200 tells Stripe to send this event again later.
    console.error("Stripe event not finished, waiting for a retry", event.id, err);
    return NextResponse.json({ error: "Not finished" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}

const paymentIntentId = (value: string | { id: string } | null) =>
  typeof value === "string" ? value : value?.id ?? null;

// The order the customer saved before paying (see app/api/create-checkout-session).
async function loadDraft(session: Stripe.Checkout.Session) {
  const draftId = session.metadata?.draft_id;
  if (!draftId) throw new Error(`Session ${session.id} has no draft_id`);
  const { data, error } = await supabaseAdmin
    .from("drafts")
    .select("id, public_token, user_id, payload_ciphertext, payload_iv, payload_auth_tag")
    .eq("id", draftId)
    .single();
  if (!data) throw new Error(`Could not load draft ${draftId}: ${error?.message}`);
  return {
    id: data.id as string,
    token: data.public_token as string,
    userId: (data.user_id as string | null) ?? null,
    order: openDraft(data),
  };
}

// Mails the postcard, then tells the customer what happened. Emails are sent at most once
// per order and kind, so a repeated Stripe event is harmless.
async function fulfill(session: Stripe.Checkout.Session) {
  const seen: { id: number | null } = { id: null };
  const outcome = await fulfillSteps(session, (id) => (seen.id = id));
  const orderId = seen.id;
  if (orderId !== null) {
    if (outcome === "mailed") await sendOrderEmail(orderId, "confirmed");
    else if (outcome === "refunded") await sendOrderEmail(orderId, "refunded");
    else if (outcome === "already_done") {
      // An earlier attempt may have mailed it but failed before the email went out.
      const { data } = await supabaseAdmin
        .from("orders")
        .select("lob_postcard_id, refunded_at")
        .eq("id", orderId)
        .maybeSingle();
      if (data?.refunded_at) await sendOrderEmail(orderId, "refunded");
      else if (data?.lob_postcard_id) await sendOrderEmail(orderId, "confirmed");
    }
  }
  return outcome;
}

function fulfillSteps(session: Stripe.Checkout.Session, onOrder: (id: number) => void) {
  const paymentIntent = paymentIntentId(session.payment_intent);
  const customerEmail = (session.customer_details?.email || session.customer_email || "").toLowerCase() || null;

  const update = async (orderId: number, values: Record<string, unknown>) => {
    const { error } = await supabaseAdmin.from("orders").update(values).eq("id", orderId);
    if (error) throw new Error(`Could not update order ${orderId}: ${error.message}`);
  };

  return fulfillOrder({
    async saveOrder() {
      const draft = await loadDraft(session);
      const o = draft.order;
      const message = encryptField(o.message);
      const html = o.messageHtml ? encryptField(o.messageHtml) : null;
      const signature = o.signature ? encryptField(o.signature) : null;
      const { data, error } = await supabaseAdmin
        .from("orders")
        .insert({
          stripe_session_id: session.id,
          stripe_payment_intent_id: paymentIntent,
          draft_id: draft.id,
          public_token: draft.token,
          user_id: draft.userId,
          customer_email: customerEmail,
          amount_cents: session.amount_total ?? 0,
          currency: session.currency ?? "usd",
          recipient_name: o.name,
          address_line1: o.line1,
          address_line2: o.line2 || null,
          city: o.city,
          state: o.state,
          zip: o.zip,
          photo_url: o.photoUrl,
          photo_public_id: o.photoPublicId || null,
          message_ciphertext: message.ciphertext,
          message_iv: message.iv,
          message_auth_tag: message.authTag,
          message_html_ciphertext: html?.ciphertext ?? null,
          message_html_iv: html?.iv ?? null,
          message_html_auth_tag: html?.authTag ?? null,
          signature_ciphertext: signature?.ciphertext ?? null,
          signature_iv: signature?.iv ?? null,
          signature_auth_tag: signature?.authTag ?? null,
          font_family: o.font,
          lob_status: "pending",
        })
        .select("*")
        .single();
      if (data) {
        onOrder(data.id);
        return data;
      }
      if (error?.code !== "23505") throw new Error(`Could not save order: ${error?.message}`);

      // 23505 = the unique index already has this session, so Stripe sent the event before.
      const existing = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("stripe_session_id", session.id)
        .single();
      if (!existing.data) throw new Error(`Could not load order: ${existing.error?.message}`);
      onOrder(existing.data.id);
      return existing.data;
    },

    mail(order) {
      const row = order as any;
      const message = decryptField(row.message_ciphertext, row.message_iv, row.message_auth_tag);
      const signature = row.signature_ciphertext
        ? decryptField(row.signature_ciphertext, row.signature_iv, row.signature_auth_tag)
        : "";
      const messageHtml = row.message_html_ciphertext
        ? decryptField(row.message_html_ciphertext, row.message_html_iv, row.message_html_auth_tag)
        : null;
      return createPostcard(
        {
          orderId: row.id,
          to: {
            name: row.recipient_name,
            address_line1: row.address_line1,
            address_line2: row.address_line2 || undefined,
            address_city: row.city,
            address_state: row.state,
            address_zip: row.zip,
          },
          front: row.photo_url,
          back: buildBackHtml({ message, messageHtml, signature, font: row.font_family || "" }),
        },
        `postcard-${session.id}`,
        process.env.LOB_API_KEY!
      );
    },

    linkPostcard: (order, postcardId) =>
      update(order.id, { lob_postcard_id: postcardId, lob_status: "created" }),

    async refund() {
      if (!paymentIntent) throw new Error("Paid session has no payment intent to refund");
      await stripe.refunds.create(
        { payment_intent: paymentIntent },
        { idempotencyKey: `refund-${session.id}` }
      );
    },

    setStatus: (order, status) =>
      update(order.id, {
        lob_status: status,
        ...(status === "refunded" ? { refunded_at: new Date().toISOString() } : {}),
      }),
  });
}

async function recordRefund(charge: Stripe.Charge) {
  const paymentIntent = paymentIntentId(charge.payment_intent);
  if (!charge.refunded || !paymentIntent) return; // partial refunds are ignored
  const { data, error } = await supabaseAdmin
    .from("orders")
    .update({ refunded_at: new Date().toISOString() })
    .eq("stripe_payment_intent_id", paymentIntent)
    .is("refunded_at", null)
    .select("id");
  if (error) throw new Error(`Could not record refund: ${error.message}`);
  for (const row of data ?? []) await sendOrderEmail(row.id, "refunded");
}
