import { NextResponse } from "next/server";
import { getCustomer, linkGuestOrders } from "@/lib/customer";
import { safeNextPath } from "@/lib/safeNext";
import { createSupabaseServer } from "@/lib/supabase/server";

// Where the magic link (or Google) lands: swaps the one-time code for a session cookie.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));
  const loginPage = next.startsWith("/admin") ? "/admin/login" : "/login";

  if (code) {
    const { error } = await createSupabaseServer().auth.exchangeCodeForSession(code);
    if (!error) {
      const customer = await getCustomer();
      if (customer) await linkGuestOrders(customer);
      return NextResponse.redirect(new URL(next, url.origin));
    }
    console.error("Sign-in link failed", error.message);
  }
  return NextResponse.redirect(new URL(`${loginPage}?error=link`, url.origin));
}
