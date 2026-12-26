import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/site.config";
import { COLORS, drawingSvg, type Drawing } from "./drawings";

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
  /** Title colour; ink when the card isn't for a post or note. */
  color?: string;
  /** The post's drawing, across the bottom of the card. */
  strip?: Drawing;
  /** A note's mark, set large above its title. */
  mark?: string;
};

export async function ogImage({ eyebrow, title, subtitle, meta, color = COLORS.ink, strip, mark }: Card) {
  const [serif600, serif400, mono] = await Promise.all([
    font("source-serif-4", "source-serif-4-latin-600-normal.woff"),
    font("source-serif-4", "source-serif-4-latin-400-normal.woff"),
    font("jetbrains-mono", "jetbrains-mono-latin-400-normal.woff"),
  ]);
  const t = clip(title, 110);
  const size = t.length > 80 ? 56 : t.length > 50 ? 64 : 74;
  const host = site.url.replace(/^https?:\/\//, "");
  const stripHeight = 150;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "52px 64px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Source Serif 4", fontSize: 26, color: COLORS.ink }}>
            <div style={{ fontWeight: 600 }}>{eyebrow}</div>
            <div>{meta ?? host}</div>
          </div>
          {mark ? <div style={{ marginTop: 34, fontFamily: "JetBrains Mono", fontSize: 120, lineHeight: 1, letterSpacing: -6, color }}>{mark}</div> : null}
          <div style={{ marginTop: mark ? 26 : 40, fontFamily: "Source Serif 4", fontWeight: 600, fontSize: size, lineHeight: 1.08, letterSpacing: -1.8, color }}>{t}</div>
          {subtitle ? (
            <div style={{ marginTop: 20, fontFamily: "Source Serif 4", fontWeight: 400, fontSize: 27, lineHeight: 1.38, color: COLORS.ink }}>{clip(subtitle, 150)}</div>
          ) : null}
        </div>
        {strip ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, never to the page
          <img alt="" width={OG_SIZE.width} height={stripHeight} src={`data:image/svg+xml;base64,${Buffer.from(drawingSvg(strip, OG_SIZE.width, stripHeight)).toString("base64")}`} />
        ) : (
          <div style={{ display: "flex", height: 18, background: color }} />
        )}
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
