// Cloudflare Turnstile bot check on the Pay step. Off unless both keys are set.
export const turnstileEnabled = () =>
  Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

export async function verifyTurnstile(
  token: unknown,
  ip: string | null,
  send: typeof fetch = fetch
): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;

  const form = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await send("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    const data: any = await res.json();
    return data?.success === true;
  } catch (err) {
    console.error("Turnstile check failed", err);
    return false;
  }
}

export function clientIp(headers: Headers): string | null {
  return headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",")[0].trim() || null;
}
