import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/site.config";

export const OG_SIZE = { width: 1200, height: 630 };

// Satori reads woff (not woff2). Fonts are bundled from @fontsource so builds work offline.
async function font(pkg: string, file: string) {
  return readFile(path.join(process.cwd(), "node_modules", "@fontsource", pkg, "files", file));
}

function clip(s: string, n: number) {
  return s.length <= n ? s : `${s.slice(0, s.lastIndexOf(" ", n)).replace(/[,.;:]$/, "")}…`;
}

export async function ogImage({ eyebrow, title, subtitle, meta }: { eyebrow: string; title: string; subtitle?: string; meta?: string }) {
  const [serif600, serif400, mono] = await Promise.all([
    font("source-serif-4", "source-serif-4-latin-600-normal.woff"),
    font("source-serif-4", "source-serif-4-latin-400-normal.woff"),
    font("jetbrains-mono", "jetbrains-mono-latin-400-normal.woff"),
  ]);
  const t = clip(title, 110);
  const size = t.length > 80 ? 54 : t.length > 50 ? 62 : 70;
  const host = site.url.replace(/^https?:\/\//, "");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          padding: "64px 72px 56px",
          borderBottom: "10px solid #1f5f4a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 20, height: 20, borderRadius: 5, background: "#1f5f4a" }} />
          <div style={{ fontFamily: "JetBrains Mono", fontSize: 22, letterSpacing: 2, color: "#5d5a53", textTransform: "uppercase" }}>
            {eyebrow}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontFamily: "Source Serif 4", fontWeight: 600, fontSize: size, lineHeight: 1.12, color: "#1c1b19", letterSpacing: -1 }}>
            {t}
          </div>
          {subtitle ? (
            <div style={{ fontFamily: "Source Serif 4", fontWeight: 400, fontSize: 28, lineHeight: 1.4, color: "#5d5a53" }}>
              {clip(subtitle, 150)}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "JetBrains Mono", fontSize: 20, color: "#5d5a53" }}>
          <div>{host}</div>
          <div>{meta ?? ""}</div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Source Serif 4", data: serif600, weight: 600, style: "normal" },
        { name: "Source Serif 4", data: serif400, weight: 400, style: "normal" },
        { name: "JetBrains Mono", data: mono, weight: 400, style: "normal" },
      ],
    },
  );
}
