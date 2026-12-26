import test from "node:test";
import assert from "node:assert/strict";
import { emailEnabled, renderEmail, sendOrderEmail } from "../lib/email";
import { ruleFor } from "../lib/rateLimit";
import { safeNextPath } from "../lib/safeNext";

const order = {
  recipientName: `Ann <script>alert(1)</script>`,
  city: "LA",
  state: "CA",
  orderUrl: `https://postcardly.example/success?order=abc"><img src=x>`,
};

test("order emails escape what the customer typed", () => {
  for (const kind of ["confirmed", "delivered", "returned", "refunded"] as const) {
    const { subject, html, text } = renderEmail(kind, order);
    assert.ok(subject.length > 0 && text.includes(order.orderUrl));
    assert.ok(!html.includes("<script>") && !html.includes(`"><img`));
    assert.ok(html.includes("&lt;script&gt;"));
  }
});

test("emails are off without keys and never throw", async () => {
  delete process.env.RESEND_API_KEY;
  assert.equal(emailEnabled(), false);
  let called = false;
  await sendOrderEmail(1, "confirmed", (async () => {
    called = true;
    return new Response();
  }) as typeof fetch);
  assert.equal(called, false);
});

test("sign-in redirects stay on this site", () => {
  assert.equal(safeNextPath("/account"), "/account");
  assert.equal(safeNextPath("/admin?x=1"), "/admin?x=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "", null, "javascript:alert(1)"]) {
    assert.equal(safeNextPath(bad, "/home"), "/home");
  }
});

test("account routes are rate limited", () => {
  assert.ok(ruleFor("/api/account/addresses"));
});
