// Runs after `next build`. A prerendered page with no interactive component is already complete
// HTML, but Next still ships React and a second copy of the content (the RSC payload) with it.
// This removes both, so those pages are plain HTML and CSS. Pages that do use a client
// component (search, the lab, posts with an interactive chart) are left exactly as built.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const APP = join(ROOT, ".next", "server", "app");

const walk = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p, ext) : ext.test(n) ? [p] : [];
  });

/** Names exported by "use client" files. The payload names every client component a page uses. */
export function clientExports(sources: string[]): string[] {
  return sources
    .filter((s) => /^\s*["']use client["']/.test(s))
    .flatMap((s) => [...s.matchAll(/^export (?:default )?(?:async )?(?:function|const|class) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]!));
}

export function isInteractive(html: string, names: string[]): boolean {
  return names.some((n) => html.includes(`\\"${n}\\"`));
}

export function toPlainHtml(html: string): string {
  const icons: string[] = [];
  const out = html
    // Every script except JSON-LD, which is data for search engines.
    .replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, (all, attrs: string) => (attrs.includes("application/ld+json") ? all : ""))
    .replace(/<link\b[^>]*\bas="script"[^>]*>/g, "")
    // Next appends icon links to the body and moves them with a script; put them in the head.
    .replace(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g, (tag) => (icons.push(tag), ""))
    // React's hydration markers.
    .replace(/<!--(?:\$|\/\$| |)-->/g, "");
  return out.replace("</head>", `${icons.join("")}</head>`);
}

if (import.meta.main) {
  if (!existsSync(APP)) {
    console.error("plain-html: no build output. Run `next build` first.");
    process.exit(2);
  }
  const names = clientExports(walk(join(ROOT, "src"), /\.tsx?$/).map((f) => readFileSync(f, "utf8")));
  let before = 0;
  let after = 0;
  let plain = 0;
  const kept: string[] = [];
  for (const file of walk(APP, /\.html$/)) {
    const html = readFileSync(file, "utf8");
    if (isInteractive(html, names)) {
      kept.push(relative(APP, file).replaceAll("\\", "/").replace(/\.html$/, ""));
      continue;
    }
    const next = toPlainHtml(html);
    writeFileSync(file, next);
    before += html.length;
    after += next.length;
    plain++;
  }
  const kb = (n: number) => `${Math.round(n / 1024)} KB`;
  console.log(`plain-html: ${plain} pages without JavaScript (HTML ${kb(before)} to ${kb(after)}). Interactive: ${kept.join(", ")}`);
}
