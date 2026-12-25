import { estimateMessageLines, MAX_MESSAGE_LINES } from "./messageFit";

// Stripe allows 500 characters per metadata value, which is also the message limit in the UI.
export const MAX_MESSAGE = 500;
export const MAX_SIGNATURE = 100;

type Result = { error: string } | { metadata: Record<string, string> };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// Checks an order before the customer pays, so we never charge for a postcard we cannot print.
export function readCheckout(body: any, cloudName: string): Result {
  const address = body?.address || {};
  const metadata: Record<string, string> = {
    name: text(address.name),
    line1: text(address.address_line1 || address.line1),
    line2: text(address.address_line2 || address.line2),
    city: text(address.city),
    state: text(address.state),
    zip: text(address.zip),
    photoUrl: text(body?.photoUrl),
    photoPublicId: text(body?.photoPublicId),
    message: text(body?.message),
    signature: text(body?.signature),
    message_font: text(body?.messageFont),
  };
  const required = ["name", "line1", "city", "state", "zip", "photoUrl", "message"];
  if (required.some((key) => !metadata[key])) return { error: "Missing required fields" };
  if (metadata.message.length > MAX_MESSAGE) {
    return { error: `Message must be ${MAX_MESSAGE} characters or fewer` };
  }
  if (estimateMessageLines(metadata.message) > MAX_MESSAGE_LINES) {
    return { error: "Message has too many lines to fit on the postcard. Please remove some line breaks." };
  }
  if (metadata.signature.length > MAX_SIGNATURE) {
    return { error: `Signature must be ${MAX_SIGNATURE} characters or fewer` };
  }
  if (!cloudName || !metadata.photoUrl.startsWith(`https://res.cloudinary.com/${cloudName}/`)) {
    return { error: "Photo was not uploaded correctly. Please upload it again." };
  }
  if (Object.values(metadata).some((value) => value.length > 500)) {
    return { error: "One of the fields is too long" };
  }
  return { metadata };
}
