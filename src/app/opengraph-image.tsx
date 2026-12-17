import { ImageResponse } from "next/og";

export const alt =
  "Dheeran Cab & Travels — Your Journey. Our Responsibility. Erode, Tamil Nadu.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "#FFD600",
        color: "#111111",
        display: "flex",
        flexDirection: "column",
        padding: "60px 70px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ fontSize: 30, fontWeight: 800, display: "flex" }}>
        DHEERAN CAB & TRAVELS
      </div>
      <div
        style={{
          fontSize: 79,
          letterSpacing: -4,
          lineHeight: 1.1,
          fontWeight: 900,
          marginTop: 85,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <span>YOUR JOURNEY.</span>
        <span>OUR RESPONSIBILITY.</span>
      </div>
      <div
        style={{
          marginTop: "auto",
          fontSize: 23,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>Erode, Tamil Nadu</span>
        <span>+91 96293 72947</span>
      </div>
    </div>,
    size,
  );
}
