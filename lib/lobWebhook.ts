import crypto from "crypto";

export function verifyLobSignature(
  body: string,
  timestamp: string,
  signature: string,
  secret: string
): boolean {
  if (!secret || !timestamp || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest();
  const given = Buffer.from(signature.trim(), "hex");
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

const STATUS_BY_EVENT: Record<string, string> = {
  "postcard.created": "created",
  "postcard.mailed": "mailed",
  "postcard.in_transit": "in_transit",
  "postcard.in_local_area": "in_local_area",
  "postcard.processed_for_delivery": "processed_for_delivery",
  "postcard.delivered": "delivered",
  "postcard.returned_to_sender": "returned",
  "postcard.failed": "failed",
  "postcard.rejected": "failed",
  "postcard.deleted": "failed",
};

// Webhooks can arrive late, so a status may only replace an earlier one.
const STATUS_ORDER: string[][] = [
  ["pending", "retrying", "unknown"],
  ["created"],
  ["mailed"],
  ["in_transit"],
  ["in_local_area"],
  ["processed_for_delivery"],
  ["delivered"],
  ["returned", "failed"],
];

export type LobUpdate = {
  postcardId: string;
  eventType: string;
  status: string;
  replaces: string[];
};

// Returns null for events that do not change an order.
export function readLobEvent(event: any): LobUpdate | null {
  const eventType = event?.event_type?.id;
  const postcardId = event?.body?.id;
  if (typeof eventType !== "string" || typeof postcardId !== "string") return null;
  if (!Object.hasOwn(STATUS_BY_EVENT, eventType)) return null;
  const status = STATUS_BY_EVENT[eventType];
  const step = STATUS_ORDER.findIndex((names) => names.includes(status));
  return { postcardId, eventType, status, replaces: STATUS_ORDER.slice(0, step).flat() };
}
