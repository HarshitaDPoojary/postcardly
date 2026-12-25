import { MailError } from "./fulfillment";

export type Postcard = {
  to: {
    name: string;
    address_line1: string;
    address_line2?: string;
    address_city: string;
    address_state: string;
    address_zip: string;
  };
  front: string;
  back: string;
  orderId: number;
};

// Calls Lob's API directly so we can see the HTTP status and send an idempotency key.
export async function createPostcard(
  postcard: Postcard,
  idempotencyKey: string,
  apiKey: string,
  send: typeof fetch = fetch
): Promise<string> {
  const { orderId, to, front, back } = postcard;
  let response: Response;
  try {
    response = await send("https://api.lob.com/v1/postcards", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        to: { ...to, address_country: "US" },
        size: "4x6",
        front,
        back,
        use_type: "operational",
        metadata: { order_id: String(orderId) },
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new MailError("Could not reach Lob");
  }
  const body: any = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new MailError(body?.error?.message || `Lob answered ${response.status}`, response.status);
  }
  if (typeof body.id !== "string") throw new MailError("Lob did not return a postcard id");
  return body.id;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildBackHtml(message: string, signature: string, font: string): string {
  // The font name comes from the browser, so only allow plain names.
  const family = /^[A-Za-z0-9 ]{1,60}$/.test(font) ? font : "Special Elite";
  return `<html>
  <head>
    <link href="https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}&display=swap" rel="stylesheet" />
    <style>
      body { font-family: '${family}', serif; font-size: 14px; padding: 0.5in; }
      .message { white-space: pre-wrap; line-height: 1.4; }
      .signature { margin-top: 16px; font-weight: 600; }
    </style>
  </head>
  <body>
    <div class="message">${escapeHtml(message)}</div>
    ${signature ? `<div class="signature">— ${escapeHtml(signature)}</div>` : ""}
  </body>
</html>`;
}
