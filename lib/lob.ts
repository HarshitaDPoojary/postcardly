import { DEFAULT_FONT, knownFont } from "./fonts";
import { MailError } from "./fulfillment";
import { sanitizeMessageHtml } from "./messageHtml";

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

// Back of a 4x6 postcard as Lob renders it: 6.25 x 4.25 in including 0.125 in bleed.
// Lob prints the recipient address, postage and barcode in an ink-free area of
// 3.2835 x 2.375 in, 0.275 in from the right edge and 0.25 in from the bottom.
// The message column stays left of that area, inside the 0.25 in safe margin.
export const BACK = {
  width: 6.25,
  height: 4.25,
  safe: 0.375, // bleed plus Lob's recommended safe margin
  messageWidth: 2.2, // ends ~0.5 in before the ink-free area starts at 2.69 in
} as const;

export type CardBack = {
  message: string; // plain text, used when there is no formatted version
  messageHtml?: string | null; // editor HTML; sanitized again here before printing
  signature: string;
  font: string; // default font for the whole message
};

export function buildBackHtml({ message, messageHtml, signature, font }: CardBack): string {
  const family = knownFont(font) ?? DEFAULT_FONT;
  const formatted = messageHtml ? sanitizeMessageHtml(messageHtml) : null;
  const body = formatted?.html.trim()
    ? `<div class="message rich">${formatted.html}</div>`
    : `<div class="message">${escapeHtml(message)}</div>`;

  // Only fonts from the editor's list can reach this URL.
  const fontParams = [...new Set([family, ...(formatted?.fonts ?? [])])]
    .map((f) => `family=${f.replace(/ /g, "+")}`)
    .join("&");
  const columnHeight = BACK.height - 2 * BACK.safe;
  return `<html>
  <head>
    <meta charset="utf-8" />
    <link href="https://fonts.googleapis.com/css2?${fontParams}&display=swap" rel="stylesheet" />
    <style>
      @page { size: ${BACK.width}in ${BACK.height}in; margin: 0; }
      html, body { margin: 0; padding: 0; width: ${BACK.width}in; height: ${BACK.height}in; }
      .column {
        position: absolute;
        left: ${BACK.safe}in;
        top: ${BACK.safe}in;
        width: ${BACK.messageWidth}in;
        height: ${columnHeight}in;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        font-family: '${family}', serif;
        font-size: 9pt;
        line-height: 1.35;
        color: #111;
      }
      .message { white-space: pre-wrap; overflow-wrap: anywhere; }
      .message.rich { white-space: normal; }
      .message.rich p { margin: 0; }
      .message.rich ul, .message.rich ol { margin: 0; padding-left: 1.2em; }
      .signature { margin-top: 0.15in; font-weight: 600; }
    </style>
  </head>
  <body>
    <div class="column">
      ${body}
      ${signature ? `<div class="signature">— ${escapeHtml(signature)}</div>` : ""}
    </div>
  </body>
</html>`;
}
