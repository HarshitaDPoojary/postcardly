import { NextResponse } from "next/server";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const { address, photoUrl, photoMetadata, message, messageHtml, signature, font } = body;

    if (!address || !photoUrl || !(message || messageHtml)) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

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
      metadata: {
        name: address.name,
        line1: address.address_line1 || address.line1,
        line2: address.address_line2 || address.line2 || "",
        city: address.city,
        state: address.state,
        zip: address.zip,
        photoUrl: photoUrl.startsWith('data:') ? 'uploaded_image' : photoUrl.substring(0, 490),
        photoPublicId: photoMetadata?.publicId ? photoMetadata.publicId.substring(0, 490) : null,
        photoFilename: photoMetadata?.filename ? photoMetadata.filename.substring(0, 490) : null,
        message: (message || "").substring(0, 490),
        message_html: (messageHtml || "").substring(0, 490),
        signature: (signature || "").substring(0, 490),
        address_font: (font || "").substring(0, 490),
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error("Error creating checkout session", err);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
