import { Ratelimit } from "@upstash/ratelimit";
// The fetch-based client: middleware runs in the Edge runtime, where Node APIs are missing.
import { Redis } from "@upstash/redis/cloudflare";

// Per-visitor limits for routes that cost money (Cloudinary, Google, Stripe) or can be scraped.
// Webhooks are not listed: Stripe and Lob must never be refused.
export type Rule = { prefix: string; limit: number; windowSec: number };

export const RULES: Rule[] = [
  { prefix: "/api/upload-image", limit: 10, windowSec: 600 },
  { prefix: "/api/create-checkout-session", limit: 10, windowSec: 600 },
  { prefix: "/api/verify-address", limit: 30, windowSec: 600 },
  { prefix: "/api/address-from-place", limit: 60, windowSec: 600 },
  { prefix: "/api/auto-complete-address", limit: 150, windowSec: 600 },
  { prefix: "/api/orders/", limit: 120, windowSec: 600 }, // the success page polls
  { prefix: "/api/account/", limit: 120, windowSec: 600 },
];

export const ruleFor = (path: string) => RULES.find((r) => path.startsWith(r.prefix)) ?? null;

export type Verdict = { ok: boolean; retryAfterSec: number };

// Fallback when Upstash is not configured: counts per server instance, so it is best effort.
export class MemoryLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();

  check(key: string, rule: Rule, now = Date.now()): Verdict {
    if (this.hits.size > 10_000) {
      this.hits.forEach((entry, k) => {
        if (entry.resetAt <= now) this.hits.delete(k);
      });
    }
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + rule.windowSec * 1000 };
      this.hits.set(key, entry);
    }
    entry.count++;
    return { ok: entry.count <= rule.limit, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
}

const memory = new MemoryLimiter();
const upstash = new Map<string, Ratelimit>();

function upstashFor(rule: Rule): Ratelimit | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  let limiter = upstash.get(rule.prefix);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(rule.limit, `${rule.windowSec} s`),
      prefix: `rl:${rule.prefix}`,
    });
    upstash.set(rule.prefix, limiter);
  }
  return limiter;
}

// Returns null when the path has no limit.
export async function checkRateLimit(path: string, ip: string): Promise<Verdict | null> {
  const rule = ruleFor(path);
  if (!rule) return null;
  const limiter = upstashFor(rule);
  if (!limiter) return memory.check(`${rule.prefix}:${ip}`, rule);
  try {
    const result = await limiter.limit(ip);
    return { ok: result.success, retryAfterSec: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)) };
  } catch (err) {
    // Redis being down should not take the shop down with it.
    console.error("Rate limiter unavailable, using memory", err);
    return memory.check(`${rule.prefix}:${ip}`, rule);
  }
}
