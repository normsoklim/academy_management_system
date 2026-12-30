import { ImageResponse } from "next/og";

// Default share image for every public page (T3.7). English only: the built-in font has no Khmer.
export const alt = "Ann & Associates Academy: courses and live webinars in Cambodia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#f5f4ef",
        color: "#252422",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", color: "#e93d36" }}>
        <span style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1 }}>
          ANN &amp; ASSOCIATES
        </span>
        <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: 8 }}>ACADEMY</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 58, fontWeight: 700, lineHeight: 1.1 }}>
          Courses and live webinars
        </span>
        <span style={{ marginTop: 20, fontSize: 30, color: "#5c5852" }}>
          AI · LAW · TAX · HR · IT · BUS
        </span>
      </div>
    </div>,
    size,
  );
}
