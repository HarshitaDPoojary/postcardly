import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

process.env.POSTCARD_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");

import { isPublicToken, newPublicToken, openDraft, sealDraft, type DraftOrder } from "../lib/drafts";
import { checkEnv, REQUIRED } from "../lib/env";
import { knownFont } from "../lib/fonts";
import { sanitizeMessageHtml } from "../lib/messageHtml";
import { customerStatus } from "../lib/orderStatus";
import { MemoryLimiter, ruleFor } from "../lib/rateLimit";
import { verifyTurnstile } from "../lib/turnstile";

test("message HTML keeps simple formatting and drops everything else", () => {
  const { html, fonts } = sanitizeMessageHtml(
    `<div align="center" onclick="x">Hi <b style="background:url(x)">there</b></div>` +
      `<font face="Dancing Script">fancy</font><span style="font-family: Comic Sans MS; color: red">plain</span>` +
      `<ul><li>one</li></ul><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:x">link</a>` +
      `<span style="font-size: expression(alert(1)); font-size: larger">big</span>`
  );
  assert.equal(
    html,
    `<div style="text-align:center">Hi <b>there</b></div>` +
      `<span style="font-family:'Dancing Script'">fancy</span><span>plain</span>` +
      `<ul><li>one</li></ul>link<span style="font-size:larger">big</span>`
  );
  assert.deepEqual(fonts, ["Dancing Script"]);
});

test("only fonts the editor offers are accepted", () => {
  assert.equal(knownFont(`"dancing script", cursive`), "Dancing Script");
  assert.equal(knownFont("Arial"), null);
  assert.equal(knownFont("Lora'); } body { x"), null);
});

test("drafts are encrypted and come back unchanged", () => {
  const order: DraftOrder = {
    name: "Ada", line1: "1 Main St", line2: "", city: "LA", state: "CA", zip: "90001",
    photoUrl: "https://res.cloudinary.com/me/a.jpg", photoPublicId: "a", message: "Hello",
    messageHtml: "<b>Hello</b>", signature: "A", font: "Lora",
  };
  const sealed = sealDraft(order);
  assert.ok(!sealed.payload_ciphertext.includes("Ada"));
  assert.deepEqual(openDraft(sealed), order);
  assert.throws(() => openDraft({ ...sealed, payload_auth_tag: Buffer.alloc(16).toString("base64") }));
});

test("order links are long random tokens", () => {
  const a = newPublicToken();
  assert.ok(isPublicToken(a) && a !== newPublicToken());
  for (const bad of ["", "short", "x".repeat(43) + "!", "../../etc/passwd", null]) assert.ok(!isPublicToken(bad));
});

test("rate limits block a burst and reset after the window", () => {
  const rule = ruleFor("/api/upload-image")!;
  const limiter = new MemoryLimiter();
  const results = Array.from({ length: rule.limit + 1 }, () => limiter.check("ip", rule, 0).ok);
  assert.deepEqual(results.slice(-2), [true, false]);
  assert.ok(limiter.check("other-ip", rule, 0).ok);
  assert.ok(limiter.check("ip", rule, rule.windowSec * 1000).ok);
  assert.equal(ruleFor("/api/stripe-webhook"), null);
  assert.equal(ruleFor("/api/lob-webhook"), null);
});

test("missing or malformed settings are reported", () => {
  const good = Object.fromEntries(Object.keys(REQUIRED).map((k) => [k, "x"]));
  Object.assign(good, {
    NEXT_PUBLIC_BASE_URL: "https://postcardly.example",
    NEXT_PUBLIC_SUPABASE_URL: "https://p.supabase.co",
    STRIPE_SECRET_KEY: "sk_live_x",
    STRIPE_WEBHOOK_SECRET: "whsec_x",
    LOB_API_KEY: "live_x",
    POSTCARD_ENCRYPTION_KEY: process.env.POSTCARD_ENCRYPTION_KEY,
  });
  assert.deepEqual(checkEnv(good).problems, []);
  const bad = checkEnv({
    ...good,
    POSTCARD_ENCRYPTION_KEY: Buffer.alloc(24).toString("base64"),
    STRIPE_SECRET_KEY: "",
    UPSTASH_REDIS_REST_URL: "https://x",
  }).problems.join("\n");
  assert.match(bad, /POSTCARD_ENCRYPTION_KEY must be 32/);
  assert.match(bad, /STRIPE_SECRET_KEY is not set/);
  assert.match(bad, /UPSTASH_REDIS_REST_TOKEN must be set together/);
});

test("the bot check is skipped when off and enforced when on", async () => {
  assert.equal(await verifyTurnstile(undefined, null), true);
  process.env.TURNSTILE_SECRET_KEY = "secret";
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site";
  try {
    const reply = (success: boolean) => (async () => Response.json({ success })) as typeof fetch;
    assert.equal(await verifyTurnstile(undefined, null, reply(true)), false);
    assert.equal(await verifyTurnstile("tok", "1.2.3.4", reply(false)), false);
    assert.equal(await verifyTurnstile("tok", "1.2.3.4", reply(true)), true);
    const down = (async () => { throw new Error("offline"); }) as typeof fetch;
    assert.equal(await verifyTurnstile("tok", null, down), false);
  } finally {
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  }
});

test("customers see a plain status, and refunds win", () => {
  assert.equal(customerStatus("in_transit", null), "on_the_way");
  assert.equal(customerStatus("retrying", null), "processing");
  assert.equal(customerStatus("needs_review", null), "problem");
  assert.equal(customerStatus("delivered", "2026-01-01"), "refunded");
});
