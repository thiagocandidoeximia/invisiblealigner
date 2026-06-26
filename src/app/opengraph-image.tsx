import { ImageResponse } from "next/og";

// Branded link preview (WhatsApp, social, etc.). Generated at request time.
export const runtime = "nodejs";
export const alt = "Invisible Aligner — Prévia Ortodôntica";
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
          alignItems: "center",
          justifyContent: "center",
          background: "#0B0C0E",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 92, fontWeight: 800, letterSpacing: 8, lineHeight: 1 }}>
          INVISIBLE
        </div>
        <div
          style={{
            fontSize: 92,
            fontWeight: 800,
            letterSpacing: 8,
            lineHeight: 1,
            color: "#C8CCD0",
          }}
        >
          ALIGNER
        </div>
        <div
          style={{
            width: 360,
            height: 2,
            marginTop: 30,
            marginBottom: 24,
            background: "#8A9095",
          }}
        />
        <div style={{ fontSize: 30, letterSpacing: 10, color: "#E8EAEC" }}>
          PERFORMANCE PARA SORRIR
        </div>
      </div>
    ),
    { ...size },
  );
}
