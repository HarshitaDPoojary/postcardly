import { ImageResponse } from "next/og";

// The preview image shown when someone shares a Postcardly link.
export const runtime = "edge";
export const alt = "Postcardly: send a real postcard from your browser";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(180deg, #f6f8fb 0%, #e2e8f0 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -2 }}>Postcardly</div>
        <div style={{ fontSize: 44, marginTop: 24, color: "#334155" }}>
          Your photo and message, printed and mailed by USPS.
        </div>
        <div style={{ fontSize: 32, marginTop: 40, color: "#2563eb" }}>$4 a postcard, anywhere in the US</div>
      </div>
    ),
    size
  );
}
