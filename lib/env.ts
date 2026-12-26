// Every environment variable the app reads. `.env.example` lists the same names.
type Check = (value: string) => string | null; // returns a problem, or null when fine

const present: Check = () => null;
const base64Key: Check = (v) =>
  Buffer.from(v, "base64").length === 32 ? null : "must be 32 random bytes in base64";
const prefixed = (...prefixes: string[]): Check => (v) =>
  prefixes.some((p) => v.startsWith(p)) ? null : `should start with ${prefixes.join(" or ")}`;
const url: Check = (v) => (/^https?:\/\/[^\s/]+/.test(v) ? null : "must be a URL");

export const REQUIRED: Record<string, Check> = {
  NEXT_PUBLIC_BASE_URL: url,
  STRIPE_SECRET_KEY: prefixed("sk_", "rk_"),
  STRIPE_WEBHOOK_SECRET: prefixed("whsec_"),
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: present,
  SUPABASE_SERVICE_ROLE_KEY: present,
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: present,
  CLOUDINARY_API_KEY: present,
  CLOUDINARY_API_SECRET: present,
  LOB_API_KEY: prefixed("test_", "live_"),
  LOB_WEBHOOK_SECRET: present,
  POSTCARD_ENCRYPTION_KEY: base64Key,
  GOOGLE_PLACES_API_KEY: present,
};

// Features that switch off cleanly when these are missing. Pairs must be set together.
export const OPTIONAL_PAIRS: [string, string, string][] = [
  ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "shared rate limits (falls back to per-instance memory)"],
  ["NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "the bot check on the Pay step"],
  ["RESEND_API_KEY", "EMAIL_FROM", "order emails to customers"],
];

export function checkEnv(env: Record<string, string | undefined> = process.env) {
  const problems: string[] = [];
  const notes: string[] = [];
  for (const [name, check] of Object.entries(REQUIRED)) {
    const value = env[name]?.trim();
    if (!value) problems.push(`${name} is not set`);
    else {
      const problem = check(value);
      if (problem) problems.push(`${name} ${problem}`);
    }
  }
  for (const [a, b, feature] of OPTIONAL_PAIRS) {
    if (Boolean(env[a]) !== Boolean(env[b])) problems.push(`${a} and ${b} must be set together`);
    else if (!env[a]) notes.push(`${a} not set: ${feature} is off`);
  }
  if (!env.NEXT_PUBLIC_SUPPORT_EMAIL) {
    notes.push("NEXT_PUBLIC_SUPPORT_EMAIL not set: the contact and legal pages have no email to show");
  }
  if (env.NODE_ENV === "production" && env.LOB_API_KEY?.startsWith("test_")) {
    notes.push("LOB_API_KEY is a test key: postcards will not be mailed");
  }
  if (env.NODE_ENV === "production" && env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
    notes.push("STRIPE_SECRET_KEY is a test key: no real payments");
  }
  return { problems, notes };
}
