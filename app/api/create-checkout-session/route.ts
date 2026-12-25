import { NextResponse } from "next/server";
import Stripe from "stripe";
import { readCheckout } from "@/lib/checkout";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

export async function POST(request: Request) {
  try {
    const order = readCheckout(
      await request.json(),
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || ""
    );
    if ("error" in order) {
      return NextResponse.json({ error: order.error }, { status: 400 });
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
      success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/`,
      metadata: order.metadata,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Error creating checkout session", err);
    return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
  }
}
