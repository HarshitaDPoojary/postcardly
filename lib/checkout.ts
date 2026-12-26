import type { DraftOrder } from "./drafts";
import { DEFAULT_FONT, knownFont } from "./fonts";
import { MAX_MESSAGE_HTML, sanitizeMessageHtml } from "./messageHtml";
import { estimateMessageLines, MAX_MESSAGE_LINES } from "./messageFit";

export const MAX_MESSAGE = 500;
export const MAX_SIGNATURE = 100;

// Lob refuses longer values, which would only be found after the customer paid.
const MAX_LENGTH: Partial<Record<keyof DraftOrder, number>> = {
  name: 40,
  line1: 64,
  line2: 64,
  city: 200,
  state: 30,
  zip: 12,
  photoUrl: 500,
  photoPublicId: 255,
};

type Result = { error: string } | { order: DraftOrder };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// Checks an order before the customer pays, so we never charge for a postcard we cannot print.
export function readCheckout(body: any, cloudName: string): Result {
  const address = body?.address || {};
  const rawHtml = typeof body?.messageHtml === "string" ? body.messageHtml : "";
  if (rawHtml.length > MAX_MESSAGE_HTML) return { error: "Message formatting is too long" };

  const order: DraftOrder = {
    name: text(address.name),
    line1: text(address.address_line1 || address.line1),
    line2: text(address.address_line2 || address.line2),
    city: text(address.city),
    state: text(address.state),
    zip: text(address.zip),
    photoUrl: text(body?.photoUrl),
    photoPublicId: text(body?.photoPublicId),
    message: text(body?.message),
    messageHtml: rawHtml ? sanitizeMessageHtml(rawHtml).html : "",
    signature: text(body?.signature),
    font: knownFont(text(body?.messageFont)) ?? DEFAULT_FONT,
  };

  const required = ["name", "line1", "city", "state", "zip", "photoUrl", "message"] as const;
  if (required.some((key) => !order[key])) return { error: "Missing required fields" };
  if (order.message.length > MAX_MESSAGE) {
    return { error: `Message must be ${MAX_MESSAGE} characters or fewer` };
  }
  if (estimateMessageLines(order.message) > MAX_MESSAGE_LINES) {
    return { error: "Message has too many lines to fit on the postcard. Please remove some line breaks." };
  }
  if (order.signature.length > MAX_SIGNATURE) {
    return { error: `Signature must be ${MAX_SIGNATURE} characters or fewer` };
  }
  if (!cloudName || !order.photoUrl.startsWith(`https://res.cloudinary.com/${cloudName}/`)) {
    return { error: "Photo was not uploaded correctly. Please upload it again." };
  }
  for (const [key, max] of Object.entries(MAX_LENGTH)) {
    if (order[key as keyof DraftOrder].length > max!) {
      return { error: key === "name" ? `Recipient name must be ${max} characters or fewer` : "One of the address fields is too long" };
    }
  }
  return { order };
}
