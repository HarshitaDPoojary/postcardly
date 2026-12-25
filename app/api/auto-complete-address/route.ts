import { NextRequest, NextResponse } from "next/server";

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;

export async function GET(req: NextRequest) {
  if (!API_KEY) {
    return NextResponse.json(
      { error: "GOOGLE_PLACES_API_KEY is not set" },
      { status: 500 }
    );
  }
  console.log(API_KEY)

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("query") || "").trim();

  if (!query) {
    return NextResponse.json({ suggestions: [] });
  }

  // Address-only results in US; tweak components if you want other countries
  const url = new URL(
    "https://maps.googleapis.com/maps/api/place/autocomplete/json"
  );
  url.searchParams.set("input", query);
  url.searchParams.set("types", "address");
  url.searchParams.set("components", "country:us");
  url.searchParams.set("key", API_KEY);

  const resp = await fetch(url.toString());
  if (!resp.ok) {
    const text = await resp.text();
    console.log(text)
    console.error("Places autocomplete error:", text);
    return NextResponse.json(
      { error: "Autocomplete request failed" },
      { status: 500 }
    );
  }

  const data = await resp.json();

  if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
    console.error("Places autocomplete status:", data.status, data.error_message);
    return NextResponse.json(
      { error: data.error_message || "Autocomplete error" },
      { status: 500 }
    );
  }

  const suggestions =
    (data.predictions || []).map((p: any) => ({
      id: p.place_id as string,
      placeId: p.place_id as string,
      primary_line: p.structured_formatting?.main_text || p.description,
      description: p.description as string,
    })) ?? [];

  return NextResponse.json({ suggestions });
}
