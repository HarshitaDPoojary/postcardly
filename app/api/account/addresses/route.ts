import { NextResponse } from "next/server";
import { listAddresses } from "@/lib/addresses";
import { getCustomer } from "@/lib/customer";

const noStore = { "Cache-Control": "no-store" };

// The signed-in customer's saved addresses. Guests get 401, which the page treats as "not signed in".
export async function GET() {
  const customer = await getCustomer();
  if (!customer) return NextResponse.json({ error: "Not signed in" }, { status: 401, headers: noStore });
  try {
    return NextResponse.json(
      { email: customer.email, addresses: await listAddresses(customer.id) },
      { headers: noStore }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Could not load addresses" }, { status: 500, headers: noStore });
  }
}
