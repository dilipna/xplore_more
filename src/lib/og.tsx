import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/site.config";
import { drawingSvg, type Drawing } from "./drawings";

export const OG_SIZE = { width: 1200, height: 630 };

// Satori reads woff (not woff2). Fonts are bundled from @fontsource so builds work offline.
async function font(pkg: string, file: string) {
  return readFile(path.join(process.cwd(), "node_modules", "@fontsource", pkg, "files", file));
}

function clip(s: string, n: number) {
  return s.length <= n ? s : `${s.slice(0, s.lastIndexOf(" ", n)).replace(/[,.;:]$/, "")}…`;
}

type Card = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  meta?: string;
  /** The post's drawing, across the bottom of the card. */
  strip?: Drawing;
  /** A note's mark, set large above its title. */
  mark?: string;
};

export async function ogImage({ eyebrow, title, subtitle, meta, strip, mark }: Card) {
  const [bold, regular, mono] = await Promise.all([
    font("open-sans", "open-sans-latin-700-normal.woff"),
    font("open-sans", "open-sans-latin-400-normal.woff"),
    font("jetbrains-mono", "jetbrains-mono-latin-400-normal.woff"),
  ]);
  const NAVY = "#0e141e";
  const GREEN = "#00ea64";
  const SOFT = "#c2cbd6";
  const t = clip(title, 110);
  const size = t.length > 80 ? 48 : t.length > 50 ? 56 : 64;
  const host = site.url.replace(/^https?:\/\//, "");
  const stripHeight = 140;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: NAVY, fontFamily: "Open Sans" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "48px 64px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: SOFT }}>
            <div style={{ fontWeight: 700, color: "#ffffff" }}>{eyebrow}</div>
            <div>{meta ?? host}</div>
          </div>
          {mark ? <div style={{ marginTop: 30, fontFamily: "JetBrains Mono", fontSize: 104, lineHeight: 1, letterSpacing: -5, color: GREEN }}>{mark}</div> : null}
          <div style={{ marginTop: mark ? 24 : 40, fontWeight: 700, fontSize: size, lineHeight: 1.14, letterSpacing: -1.2, color: "#ffffff" }}>{t}</div>
          {subtitle ? <div style={{ marginTop: 20, fontSize: 25, lineHeight: 1.42, color: SOFT }}>{clip(subtitle, 150)}</div> : null}
        </div>
        {strip ? (
          <div style={{ display: "flex", background: "#ffffff", borderTop: `8px solid ${GREEN}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, never to the page */}
            <img alt="" width={OG_SIZE.width} height={stripHeight} src={`data:image/svg+xml;base64,${Buffer.from(drawingSvg(strip, OG_SIZE.width, stripHeight)).toString("base64")}`} />
          </div>
        ) : (
          <div style={{ display: "flex", height: 16, background: GREEN }} />
        )}
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Open Sans", data: bold, weight: 700, style: "normal" },
        { name: "Open Sans", data: regular, weight: 400, style: "normal" },
        { name: "JetBrains Mono", data: mono, weight: 400, style: "normal" },
      ],
    },
  );
}
