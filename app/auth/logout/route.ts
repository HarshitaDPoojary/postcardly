import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/safeNext";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function POST(request: Request) {
  await createSupabaseServer().auth.signOut();
  const next = safeNextPath(new URL(request.url).searchParams.get("next"));
  return NextResponse.redirect(new URL(next, request.url), { status: 303 });
}
