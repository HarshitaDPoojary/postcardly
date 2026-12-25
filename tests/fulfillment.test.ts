import test from "node:test";
import assert from "node:assert/strict";
import { fulfillOrder, MailError, SAFE_RETRY_MS, type Order } from "../lib/fulfillment";

// A tiny stand-in for the database, Stripe and Lob. Any step can be told to fail once.
function world(fail: Partial<Record<"save" | "mail" | "link" | "refund", Error>> = {}) {
  const w = {
    order: null as (Order & { status: string }) | null,
    postcards: new Map<string, string>(),
    refunds: 0,
    created: new Date().toISOString(),
  };
  const maybeFail = (step: keyof typeof fail) => {
    const err = fail[step];
    delete fail[step];
    if (err) throw err;
  };
  const steps = {
    async saveOrder() {
      maybeFail("save");
      w.order ??= { id: 1, created_at: w.created, lob_postcard_id: null, refunded_at: null, status: "pending" };
      return { ...w.order };
    },
    async mail(order: Order) {
      maybeFail("mail");
      const key = `order-${order.id}`;
      if (!w.postcards.has(key)) w.postcards.set(key, `psc_${w.postcards.size + 1}`);
      return w.postcards.get(key)!;
    },
    async linkPostcard(_: Order, id: string) {
      maybeFail("link");
      w.order!.lob_postcard_id = id;
      w.order!.status = "created";
    },
    async refund() {
      maybeFail("refund");
      w.refunds++;
    },
    async setStatus(_: Order, status: string) {
      w.order!.status = status;
      if (status === "refunded") w.order!.refunded_at = "now";
    },
  };
  return { w, steps };
}

test("a repeated Stripe event mails only one postcard", async () => {
  const { w, steps } = world();
  assert.equal(await fulfillOrder(steps), "mailed");
  assert.equal(await fulfillOrder(steps), "already_done");
  assert.equal(w.postcards.size, 1);
});

test("two copies arriving at the same time still mail one postcard", async () => {
  const { w, steps } = world();
  await Promise.all([fulfillOrder(steps), fulfillOrder(steps)]);
  assert.equal(w.postcards.size, 1);
});

for (const step of ["save", "link"] as const) {
  test(`a database failure at "${step}" is retried and ends with one linked postcard`, async () => {
    const { w, steps } = world({ [step]: new Error("database down") });
    await assert.rejects(fulfillOrder(steps));
    assert.equal(await fulfillOrder(steps), "mailed");
    assert.equal(w.postcards.size, 1);
    assert.equal(w.order!.lob_postcard_id, "psc_1");
  });
}

test("a Lob outage is retried and never refunded", async () => {
  for (const status of [undefined, 401, 409, 429, 500]) {
    const { w, steps } = world({ mail: new MailError("unavailable", status) });
    await assert.rejects(fulfillOrder(steps));
    assert.equal(w.order!.status, "retrying");
    assert.equal(await fulfillOrder(steps), "mailed");
    assert.equal(w.refunds, 0);
  }
});

test("a postcard Lob refuses is refunded once and never mailed", async () => {
  const { w, steps } = world({ mail: new MailError("bad address", 422) });
  assert.equal(await fulfillOrder(steps), "refunded");
  assert.equal(await fulfillOrder(steps), "already_done");
  assert.equal(w.refunds, 1);
  assert.equal(w.postcards.size, 0);
});

test("a failed refund is not reported as finished", async () => {
  const { w, steps } = world({ mail: new MailError("bad address", 422), refund: new Error("Stripe down") });
  await assert.rejects(fulfillOrder(steps));
  assert.equal(w.order!.refunded_at, null);
});

test("an old unfinished order goes to a person, not back to Lob", async () => {
  const { w, steps } = world();
  assert.equal(await fulfillOrder(steps, Date.parse(w.created) + SAFE_RETRY_MS + 1), "needs_review");
  assert.equal(w.postcards.size, 0);
});
