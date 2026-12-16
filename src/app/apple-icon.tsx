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
          background: "#1f5f4a",
        }}
      >
        <svg width="132" height="132" viewBox="0 0 64 64">
          <path d="M19 16h11.5C42 16 48 22.6 48 32s-6 16-17.5 16H19V16zm8 7v18h3.3c6.7 0 9.7-3.4 9.7-9s-3-9-9.7-9H27z" fill="#fbfaf7" />
        </svg>
      </div>
    ),
    size,
  );
}
