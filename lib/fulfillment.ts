// What happens after a customer pays. No Stripe, Lob or database code lives here,
// so every failure can be tested without real accounts.

export type Order = {
  id: number;
  created_at: string;
  lob_postcard_id: string | null;
  refunded_at: string | null;
};

export class MailError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }

  // 400 and 422 mean the postcard itself was refused (for example, a bad address),
  // so trying again cannot help. Everything else may work on a later attempt.
  get permanent() {
    return this.status === 400 || this.status === 422;
  }
}

export type Steps = {
  // Saves the order, or returns the existing one if this payment was already saved.
  saveOrder(): Promise<Order>;
  // Must use the same idempotency key every time for the same order.
  mail(order: Order): Promise<string>;
  linkPostcard(order: Order, postcardId: string): Promise<void>;
  refund(order: Order): Promise<void>;
  setStatus(order: Order, status: "retrying" | "refunded" | "needs_review"): Promise<void>;
};

export type Outcome = "mailed" | "already_done" | "refunded" | "needs_review";

// Lob remembers an idempotency key for a limited time. After that, retrying could mail
// a second postcard, so a person has to check the order instead.
export const SAFE_RETRY_MS = 23 * 60 * 60 * 1000;

// Throws if the work is not finished. The webhook then answers 500 and Stripe tries again.
export async function fulfillOrder(steps: Steps, now = Date.now()): Promise<Outcome> {
  const order = await steps.saveOrder();
  if (order.lob_postcard_id || order.refunded_at) return "already_done";

  if (now - Date.parse(order.created_at) > SAFE_RETRY_MS) {
    await steps.setStatus(order, "needs_review");
    return "needs_review";
  }

  let postcardId: string;
  try {
    postcardId = await steps.mail(order);
  } catch (err) {
    if (err instanceof MailError && err.permanent) {
      await steps.refund(order);
      await steps.setStatus(order, "refunded");
      return "refunded";
    }
    await steps.setStatus(order, "retrying");
    throw err;
  }
  await steps.linkPostcard(order, postcardId);
  return "mailed";
}
