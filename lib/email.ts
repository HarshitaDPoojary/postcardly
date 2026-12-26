import { supabaseAdmin } from "./supabaseAdmin";

// Order emails through Resend (https://resend.com). Off unless RESEND_API_KEY and EMAIL_FROM are set.
export type EmailKind = "confirmed" | "delivered" | "returned" | "refunded";

export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

type OrderForEmail = { recipientName: string; city: string; state: string; orderUrl: string };

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderEmail(kind: EmailKind, o: OrderForEmail): { subject: string; html: string; text: string } {
  const to = `${o.recipientName} in ${o.city}, ${o.state}`;
  const copy: Record<EmailKind, { subject: string; body: string }> = {
    confirmed: {
      subject: `Your postcard to ${o.recipientName} is being printed`,
      body: `Thanks for your order! Your postcard to ${to} is being printed and will be mailed by USPS. It usually arrives in 5 to 7 business days.`,
    },
    delivered: {
      subject: `Your postcard to ${o.recipientName} was delivered`,
      body: `Good news: USPS reports that your postcard to ${to} has been delivered.`,
    },
    returned: {
      subject: `Your postcard to ${o.recipientName} came back`,
      body: `USPS returned your postcard to ${to} as undeliverable. Reply to this email and we will help you sort it out.`,
    },
    refunded: {
      subject: `Your postcard order was refunded`,
      body: `We couldn't mail your postcard to ${to}, so we've refunded your payment in full. It can take 5 to 10 days to show on your statement.`,
    },
  };
  const { subject, body } = copy[kind];
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const text = `${body}\n\nView your order: ${o.orderUrl}\n${support ? `\nQuestions? ${support}\n` : ""}\n— Postcardly`;
  const html = `<!doctype html><html><body style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;max-width:520px;margin:0 auto;padding:24px">
<h1 style="font-size:20px;margin:0 0 16px">${escape(subject)}</h1>
<p style="line-height:1.5">${escape(body)}</p>
<p><a href="${escape(o.orderUrl)}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">View your order</a></p>
${support ? `<p style="color:#64748b;font-size:13px">Questions? Write to ${escape(support)}.</p>` : ""}
<p style="color:#64748b;font-size:13px">— Postcardly</p>
</body></html>`;
  return { subject, html, text };
}

// Sends one kind of email for an order at most once. Never throws: an email problem
// must not make a payment or Lob webhook fail.
export async function sendOrderEmail(orderId: number, kind: EmailKind, send: typeof fetch = fetch): Promise<void> {
  if (!emailEnabled()) return;
  let claimed = false;
  // Lets a later webhook retry send it again.
  const release = () => supabaseAdmin.from("order_emails").delete().eq("order_id", orderId).eq("kind", kind);
  try {
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("customer_email, public_token, recipient_name, city, state")
      .eq("id", orderId)
      .maybeSingle();
    if (!order?.customer_email || !order.public_token) return;

    // Claim the email first; if this row already exists it was sent before.
    const claim = await supabaseAdmin.from("order_emails").insert({ order_id: orderId, kind });
    if (claim.error) {
      if (claim.error.code !== "23505") console.error("Could not record email", claim.error);
      return;
    }
    claimed = true;

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const content = renderEmail(kind, {
      recipientName: order.recipient_name,
      city: order.city,
      state: order.state,
      orderUrl: `${baseUrl}/success?order=${order.public_token}`,
    });
    const res = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `order-${orderId}-${kind}`,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [order.customer_email],
        reply_to: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || undefined,
        ...content,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("Email not sent", orderId, kind, res.status, await res.text().catch(() => ""));
      await release();
    }
  } catch (err) {
    console.error("Email failed", orderId, kind, err);
    if (claimed) await Promise.resolve(release()).catch(() => {});
  }
}
