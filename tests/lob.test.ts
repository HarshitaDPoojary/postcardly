import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { MailError } from "../lib/fulfillment";
import { BACK, buildBackHtml, createPostcard } from "../lib/lob";
import { estimateMessageLines, MAX_MESSAGE_LINES } from "../lib/messageFit";
import { readLobEvent, verifyLobSignature } from "../lib/lobWebhook";
import { readCheckout } from "../lib/checkout";

const event = (type: string) => ({ id: "evt_1", event_type: { id: type }, body: { id: "psc_1" } });

test("only correctly signed Lob webhooks are accepted", () => {
  const sign = (body: string) => crypto.createHmac("sha256", "s").update(`1.${body}`).digest("hex");
  assert.ok(verifyLobSignature("{}", "1", sign("{}"), "s"));
  assert.ok(!verifyLobSignature("{ }", "1", sign("{}"), "s"));
  assert.ok(!verifyLobSignature("{}", "2", sign("{}"), "s"));
  assert.ok(!verifyLobSignature("{}", "1", "zz", "s"));
  assert.ok(!verifyLobSignature("{}", "1", sign("{}"), ""));
});

test("a late webhook cannot move an order backwards", () => {
  assert.ok(!readLobEvent(event("postcard.mailed"))!.replaces.includes("delivered"));
  assert.ok(readLobEvent(event("postcard.delivered"))!.replaces.includes("mailed"));
  assert.ok(readLobEvent(event("postcard.returned_to_sender"))!.replaces.includes("delivered"));
});

test("unrelated or malformed Lob events are ignored", () => {
  for (const e of [null, {}, event("postcard.rendered_pdf"), event("constructor"), { type: "postcard.mailed" }]) {
    assert.equal(readLobEvent(e), null);
  }
});

const card = {
  orderId: 7, front: "https://x", back: "<html></html>",
  to: { name: "A", address_line1: "1 St", address_city: "LA", address_state: "CA", address_zip: "90001" },
};

test("Lob requests carry the idempotency key and order id", async () => {
  let sent: any;
  const id = await createPostcard(card, "key-1", "test_x", (async (_: any, init: any) => {
    sent = init;
    return Response.json({ id: "psc_9" });
  }) as typeof fetch);
  assert.equal(id, "psc_9");
  assert.equal(sent.headers["Idempotency-Key"], "key-1");
  assert.equal(JSON.parse(sent.body).metadata.order_id, "7");
});

test("Lob errors say whether retrying can help", async () => {
  const reply = (status: number) =>
    (async () => Response.json({ error: { message: "no" } }, { status })) as typeof fetch;
  const failure = (send: typeof fetch) => createPostcard(card, "k", "test_x", send).then(() => null, (e) => e);
  assert.equal((await failure(reply(422))).permanent, true);
  assert.equal((await failure(reply(503))).permanent, false);
  const offline = await failure((async () => { throw new TypeError("offline"); }) as typeof fetch);
  assert.ok(offline instanceof MailError && !offline.permanent);
});

test("the printed message is escaped and unsafe font names are dropped", () => {
  const html = buildBackHtml({ message: "<script>&", signature: "", font: "x';} body{" });
  assert.ok(html.includes("&lt;script&gt;&amp;") && html.includes("Special Elite") && !html.includes("body{'"));
});

test("formatted messages print sanitized, with only the fonts they use", () => {
  const html = buildBackHtml({
    message: "hi",
    messageHtml: `<span style="font-family: 'Caveat'">hi</span><img src=x onerror=alert(1)><script>x()</script>`,
    signature: "",
    font: "Lora",
  });
  assert.ok(html.includes(`class="message rich"`) && html.includes("font-family:'Caveat'"));
  assert.ok(!html.includes("<img") && !html.includes("<script>x()"));
  assert.ok(html.includes("family=Lora&family=Caveat&display=swap"));
});

test("the message column stays clear of Lob's address and postage area", () => {
  // Lob's ink-free area on a 4x6 back starts 0.275 + 3.2835 in from the right edge.
  const inkFreeLeft = BACK.width - 0.275 - 3.2835;
  assert.ok(BACK.safe + BACK.messageWidth < inkFreeLeft);
  const html = buildBackHtml({ message: "hi", signature: "me", font: "Lora" });
  assert.ok(html.includes(`width: ${BACK.messageWidth}in`) && html.includes(`size: ${BACK.width}in ${BACK.height}in`));
});

test("messages are measured in printed lines", () => {
  assert.equal(estimateMessageLines("m".repeat(500)), 18);
  assert.equal(estimateMessageLines("a\nb\n\nc"), 4);
  assert.ok(estimateMessageLines("x\n".repeat(MAX_MESSAGE_LINES)) > MAX_MESSAGE_LINES);
});

test("checkout is refused before payment when the order cannot be printed", () => {
  const good = {
    address: { name: "A", address_line1: "1 St", city: "LA", state: "CA", zip: "90001" },
    photoUrl: "https://res.cloudinary.com/me/a.jpg", message: "m".repeat(500),
  };
  const ok = readCheckout({ ...good, messageFont: "Comic Sans", messageHtml: "<b onclick=x>hi</b>" }, "me");
  if (!("order" in ok)) throw new Error(ok.error);
  assert.equal(ok.order.font, "Special Elite"); // unknown fonts fall back
  assert.equal(ok.order.messageHtml, "<b>hi</b>");
  for (const bad of [
    null, { ...good, message: "m".repeat(501) }, { ...good, message: " " }, { ...good, address: {} },
    { ...good, address: { ...good.address, name: "n".repeat(41) } }, // Lob allows 40
    { ...good, messageHtml: "x".repeat(20_001) },
    { ...good, message: "line\n".repeat(MAX_MESSAGE_LINES + 1) },
    { ...good, photoUrl: "data:image/png;base64,x" }, { ...good, photoUrl: "https://res.cloudinary.com/other/a.jpg" },
  ]) assert.ok("error" in readCheckout(bad, "me"));
});
