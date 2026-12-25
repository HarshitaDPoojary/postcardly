import { NextResponse } from "next/server";

// Prefer a dedicated API key for the Address Validation API, but fall back
// to the Places API key if provided.
const API_KEY =
  process.env.GOOGLE_ADDRESS_VALIDATION_API_KEY || process.env.GOOGLE_PLACES_API_KEY;

export async function POST(request: Request) {
  if (!API_KEY) {
    return NextResponse.json(
      { error: "Google Address Validation API key is not configured" },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const {
      name,
      address_line1,
      address_line2,
      city,
      state,
      zip,
    } = body || {};

    if (!address_line1 || !city || !state || !zip) {
      return NextResponse.json(
        { error: "Missing required address fields" },
        { status: 400 }
      );
    }

    const endpoint = `https://addressvalidation.googleapis.com/v1:validateAddress?key=${encodeURIComponent(
      API_KEY
    )}`;

    const addressLines = [address_line1];
    if (address_line2) addressLines.push(address_line2);

    const payload = {
      address: {
        addressLines,
        regionCode: "US",
        locality: city,
        administrativeArea: state,
        postalCode: zip,
      },
      // Optional: you can enable additional features here in the future
    };

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      console.error("Google Address Validation error:", data);
      return NextResponse.json(
        { error: data?.error?.message || "Address validation failed" },
        { status: resp.status || 500 }
      );
    }

    // The API returns a `result` with `verdict.deliverability` and a
    // `postalAddress` under `result.address` (may be wrapped differently),
    // be defensive when reading fields.
    const result = (data.result || data) as any;
    const verdict = result.verdict || {};
    const deliverability = (verdict.deliverability || "").toString().toUpperCase();

    // Attempt to extract a normalized/postal address from the response
    const postal = result.address?.postalAddress || result.postalAddress || {};
    const normalizedLines = postal.addressLines || result.address?.formattedAddress || [];

    const suggested = {
      name: name || "",
      address_line1:
        (Array.isArray(normalizedLines) && normalizedLines[0]) || address_line1,
      address_line2:
        (Array.isArray(normalizedLines) && normalizedLines[1]) || address_line2 || undefined,
      city: postal.locality || postal.city || city,
      state: postal.administrativeArea || postal.regionCode || state,
      zip: postal.postalCode || zip,
    };

    // Treat DELIVERABLE as verified; other values (UNKNOWN, UNDELIVERABLE, etc.)
    // will be returned as suggested.
    if (deliverability === "DELIVERABLE") {
      return NextResponse.json({ address: suggested });
    }

    return NextResponse.json({ suggested });
  } catch (err) {
    console.error("Error in verify-address route:", err);
    return NextResponse.json(
      { error: "Server error while validating address" },
      { status: 500 }
    );
  }
}
