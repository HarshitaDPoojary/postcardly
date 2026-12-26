import { NextResponse } from "next/server";
import Stripe from "stripe";
import { saveAddress } from "@/lib/addresses";
import { readCheckout } from "@/lib/checkout";
import { getCustomer } from "@/lib/customer";
import { newPublicToken, sealDraft } from "@/lib/drafts";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { clientIp, verifyTurnstile } from "@/lib/turnstile";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!(await verifyTurnstile(body?.turnstileToken, clientIp(request.headers)))) {
      return NextResponse.json(
        { error: "We couldn't confirm you're not a bot. Please try again." },
        { status: 403 }
      );
    }

    const checked = readCheckout(body, process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "");
    if ("error" in checked) {
      return NextResponse.json({ error: checked.error }, { status: 400 });
    }

    // Signed in is optional: guests check out the same way, with Stripe collecting their email.
    const customer = await getCustomer();
    if (customer && body?.saveAddress === true) await saveAddress(customer.id, checked.order);

    // Save the order before payment; Stripe only ever sees the draft id.
    const publicToken = newPublicToken();
    const { data: draft, error } = await supabaseAdmin
      .from("drafts")
      .insert({ public_token: publicToken, user_id: customer?.id ?? null, ...sealDraft(checked.order) })
      .select("id")
      .single();
    if (error || !draft) {
      console.error("Could not save draft", error);
      return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Postcardly postcard",
              description: "Printed postcard mailed via USPS",
            },
            unit_amount: 400,
          },
          quantity: 1,
        },
      ],
      client_reference_id: draft.id,
      ...(customer ? { customer_email: customer.email } : {}),
      metadata: { draft_id: draft.id },
      success_url: `${baseUrl}/success?order=${publicToken}`,
      cancel_url: `${baseUrl}/`,
    });

    const linked = await supabaseAdmin
      .from("drafts")
      .update({ stripe_session_id: session.id })
      .eq("id", draft.id);
    if (linked.error) console.error("Could not link draft to session", draft.id, linked.error);

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Error creating checkout session", err);
    return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
  }
}
