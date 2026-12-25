import { NextRequest, NextResponse } from "next/server";

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;

export async function GET(req: NextRequest) {
  if (!API_KEY) {
    return NextResponse.json(
      { error: "GOOGLE_PLACES_API_KEY is not set" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const placeId = searchParams.get("placeId");

  if (!placeId) {
    return NextResponse.json(
      { error: "placeId is required" },
      { status: 400 }
    );
  }

  const url = new URL(
    "https://maps.googleapis.com/maps/api/place/details/json"
  );
  url.searchParams.set("place_id", placeId);
  url.searchParams.set(
    "fields",
    "address_components,formatted_address"
  );
  url.searchParams.set("key", API_KEY);

  const resp = await fetch(url.toString());
  if (!resp.ok) {
    const text = await resp.text();
    console.error("Place details error:", text);
    return NextResponse.json(
      { error: "Place details request failed" },
      { status: 500 }
    );
  }

  const data = await resp.json();

  if (data.status !== "OK") {
    console.error("Place details status:", data.status, data.error_message);
    return NextResponse.json(
      { error: data.error_message || "Place details error" },
      { status: 500 }
    );
  }

  const components: any[] = data.result.address_components || [];

  const get = (type: string) =>
    components.find((c) => (c.types || []).includes(type));

  const streetNumber = get("street_number")?.long_name || "";
  const route = get("route")?.long_name || "";
  const city =
    get("locality")?.long_name ||
    get("sublocality")?.long_name ||
    get("postal_town")?.long_name ||
    "";
  const state =
    get("administrative_area_level_1")?.short_name ||
    get("administrative_area_level_1")?.long_name ||
    "";
  const zip = get("postal_code")?.long_name || "";

  const subpremise = get("subpremise")?.long_name || "";
  const premise = get("premise")?.long_name || "";

  const line1 = [streetNumber, route].filter(Boolean).join(" ");
  // Prefer subpremise (apt/suite) as address_line2 when available.
  const address_line2 = subpremise || premise || "";

  return NextResponse.json({
    address_line1: line1,
    address_line2: address_line2,
    city,
    state,
    zip,
    formatted: data.result.formatted_address as string,
  });
}
