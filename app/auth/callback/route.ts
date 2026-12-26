import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

// Where Supabase's magic link lands: swaps the one-time code for a session cookie.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || "/";
  // Only same-site paths, so the link cannot bounce people to another site.
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (code) {
    const { error } = await createSupabaseServer().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
    console.error("Sign-in link failed", error.message);
  }
  return NextResponse.redirect(new URL("/admin/login?error=link", url.origin));
}
