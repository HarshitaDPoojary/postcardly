// Runs once when the server starts. A misconfigured deploy should fail loudly at boot,
// not on the first paying customer.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkEnv } = await import("./lib/env");
  const { problems, notes } = checkEnv();
  notes.forEach((note) => console.warn(`[env] ${note}`));
  if (problems.length === 0) return;

  const message = `[env] Configuration problems:\n  - ${problems.join("\n  - ")}`;
  if (process.env.NODE_ENV === "production") throw new Error(message);
  console.error(message);
}
