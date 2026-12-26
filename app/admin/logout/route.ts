import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function POST(request: Request) {
  await createSupabaseServer().auth.signOut();
  return NextResponse.redirect(new URL("/admin/login", request.url), { status: 303 });
}
