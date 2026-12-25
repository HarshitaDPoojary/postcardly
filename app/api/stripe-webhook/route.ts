import { NextResponse } from "next/server";
import Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { encryptField, decryptField } from "@/lib/crypto";
import { Lob } from "@lob/lob-typescript-sdk";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});
const lob = new Lob({ apiKey: process.env.LOB_API_KEY! });

export const config = {
  api: {
    bodyParser: false,
  },
};

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature") || "";
  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error("Stripe webhook signature verification failed", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const meta = session.metadata || {};

    const message = meta.message || "";
    const signature = meta.signature || "";

    const encMsg = encryptField(message);
    const encSig = signature ? encryptField(signature) : null;

    const { data: orderRow, error } = await supabaseAdmin
      .from("orders")
      .insert({
        stripe_session_id: session.id,
        stripe_payment_intent_id:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id,
        amount_cents: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        recipient_name: meta.name || null,
        address_line1: meta.line1 || null,
        address_line2: meta.line2 || null,
        city: meta.city || null,
        state: meta.state || null,
        zip: meta.zip || null,
        photo_url: meta.photoUrl,
        photo_public_id: meta.photoPublicId || null,
        message_ciphertext: encMsg.ciphertext,
        message_iv: encMsg.iv,
        message_auth_tag: encMsg.authTag,
        signature_ciphertext: encSig?.ciphertext ?? null,
        signature_iv: encSig?.iv ?? null,
        signature_auth_tag: encSig?.authTag ?? null,
        font_family: meta.font_css_name || null,
        font_variant: meta.font_id || null,
        lob_status: "pending",
      })
      .select("*")
      .single();

    if (error || !orderRow) {
      console.error("Error inserting order", error);
      return NextResponse.json({ received: true });
    }

    const plainMessage = decryptField(
      orderRow.message_ciphertext,
      orderRow.message_iv,
      orderRow.message_auth_tag
    );
    const plainSignature =
      orderRow.signature_ciphertext &&
      orderRow.signature_iv &&
      orderRow.signature_auth_tag
        ? decryptField(
            orderRow.signature_ciphertext,
            orderRow.signature_iv,
            orderRow.signature_auth_tag
          )
        : "";

    const fontCssName = orderRow.font_family || "Playfair Display";
    const fontGoogleParam = meta.font_google || "Playfair+Display";

    const backHtml = buildLobBackHtml({
      message: plainMessage,
      signature: plainSignature,
      fontCssName,
      fontGoogleParam,
    });

    try {
      const postcard = await lob.postcards.create({
        to: {
          name: orderRow.recipient_name,
          address_line1: orderRow.address_line1,
          address_line2: orderRow.address_line2 || undefined,
          address_city: orderRow.city,
          address_state: orderRow.state,
          address_zip: orderRow.zip,
          address_country: "US",
        },
        from: {
          name: "Postcardly",
          address_line1: "1234 Main Street",
          address_city: "Los Angeles", 
          address_state: "CA",
          address_zip: "90210",
          address_country: "US",
        },
        size: "4x6",
        front: orderRow.photo_url,
        back: backHtml,
      });

      await supabaseAdmin
        .from("orders")
        .update({
          lob_postcard_id: (postcard as any).id,
          lob_status: "mailed",
        })
        .eq("id", orderRow.id);
    } catch (lobErr) {
      console.error("Lob postcard creation failed", lobErr);
      await supabaseAdmin
        .from("orders")
        .update({ lob_status: "failed" })
        .eq("id", orderRow.id);
    }
  }

  return NextResponse.json({ received: true });
}

function buildLobBackHtml({
  message,
  signature,
  fontCssName,
  fontGoogleParam,
}: {
  message: string;
  signature: string;
  fontCssName: string;
  fontGoogleParam: string;
}) {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeMsg = esc(message);
  const safeSig = esc(signature);

  return `
  <html>
    <head>
      <link href="https://fonts.googleapis.com/css2?family=${fontGoogleParam}&display=swap" rel="stylesheet" />
      <style>
        body {
          font-family: '${fontCssName}', serif;
          font-size: 14px;
          padding: 0.5in;
        }
        .message {
          white-space: pre-wrap;
          line-height: 1.4;
        }
        .signature {
          margin-top: 16px;
          font-weight: 600;
        }
      </style>
    </head>
    <body>
      <div class="message">${safeMsg.replace(/\n/g, "<br/>")}</div>
      ${
        safeSig
          ? `<div class="signature">— ${safeSig}</div>`
          : ""
      }
    </body>
  </html>`;
}
