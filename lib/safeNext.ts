// A same-site path to send someone to after signing in or out; anything else becomes `fallback`,
// so links cannot bounce people to another site.
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}
