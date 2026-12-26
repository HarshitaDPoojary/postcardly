import crypto from "crypto";
import { decryptField, encryptField } from "./crypto";

// Everything needed to print and mail one postcard, as checked by lib/checkout.ts.
export type DraftOrder = {
  name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  photoUrl: string;
  photoPublicId: string;
  message: string; // plain text: used for limits, previews and as a fallback
  messageHtml: string; // sanitized editor HTML, may be empty
  signature: string;
  font: string;
};

export type DraftRow = {
  id: string;
  public_token: string;
  payload_ciphertext: string;
  payload_iv: string;
  payload_auth_tag: string;
  photo_public_id: string | null;
  stripe_session_id: string | null;
};

// 32 random bytes: the only thing standing between a stranger and the order page.
export const newPublicToken = () => crypto.randomBytes(32).toString("base64url");

export const isPublicToken = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

export function sealDraft(order: DraftOrder) {
  const sealed = encryptField(JSON.stringify(order));
  return {
    payload_ciphertext: sealed.ciphertext,
    payload_iv: sealed.iv,
    payload_auth_tag: sealed.authTag,
    photo_public_id: order.photoPublicId || null,
  };
}

export function openDraft(row: Pick<DraftRow, "payload_ciphertext" | "payload_iv" | "payload_auth_tag">): DraftOrder {
  return JSON.parse(decryptField(row.payload_ciphertext, row.payload_iv, row.payload_auth_tag));
}
