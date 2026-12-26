import { ImageResponse } from "next/og";

// iOS masks its own rounded corners, so this is a full-bleed square of the site mark.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
        }}
      >
        <svg width="132" height="132" viewBox="0 0 64 64">
          <path d="M22 6h9C41 6 46.5 12 46.5 21S41 36 31 36h-9V6zm6.5 5.6v18.8h2.3c5.7 0 8.7-3.2 8.7-9.4s-3-9.4-8.7-9.4z" fill="#16191b" />
          <path d="M9 50q5.75-8 11.5 0t11.5 0 11.5 0 11.5 0" fill="none" stroke="#ff1f3d" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
