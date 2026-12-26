import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { getNotes, getPosts } from "@/lib/content";
import { COLORS, drawingFor, drawingSlugs, drawingSvg, metadataRequests, shelf } from "@/lib/drawings";
import { getResources } from "@/lib/resources";

const css = fs.readFileSync("src/app/globals.css", "utf8");
/** Bars in a path: each one is its own subpath. */
const count = (d: string) => (d.match(/M/g) ?? []).length;

describe("drawings", () => {
  it("covers every published post, and only posts that exist", () => {
    const slugs = getPosts().filter((p) => !p.draft).map((p) => p.slug);
    expect([...drawingSlugs].sort()).toEqual(slugs.sort());
  });

  it("stays inside its box and never draws a bad number", () => {
    for (const d of [...drawingSlugs.map((s) => drawingFor(s)!), shelf()]) {
      for (const s of d.shapes) {
        expect(s.d).not.toMatch(/NaN|undefined|Infinity/);
        for (const m of s.d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h(-?[\d.]+)v(-?[\d.]+)/g)) {
          const [x, y, w, h] = m.slice(1).map(Number) as [number, number, number, number];
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + w).toBeLessThanOrEqual(d.w + 0.2);
          expect(y + h).toBeLessThanOrEqual(d.h + 0.2);
        }
      }
      expect(d.caption).not.toMatch(/NaN|undefined/);
    }
  });

  it("draws one mark per measurement", () => {
    const { last, first } = metadataRequests();
    const prefix = drawingFor("prefix-cache-prompt-layout")!;
    expect(prefix.shapes.map((s) => count(s.d))).toEqual([last.length, first.length]);
    expect(shelf().shapes.reduce((n, s) => n + count(s.d), 0)).toBe(getResources().length);
  });

  it("draws exactly as many evictions as the data says", () => {
    const d = drawingFor("spec-decode-preemption")!;
    const { simulator } = JSON.parse(fs.readFileSync("content/data/pull-requests/vllm-63079.json", "utf8"));
    const blocks = (color: string) =>
      d.shapes.filter((s) => s.stroke === color).reduce((n, s) => {
        const [, a, b] = /M([\d.]+) [\d.]+H([\d.]+)/.exec(s.d)!.map(Number) as [number, number, number];
        const pitch = s.dash!.split(" ").map(Number).reduce((x, y) => x + y);
        return n + Math.round((b - a) / pitch + 0.25);
      }, 0);
    expect(blocks(COLORS.blue)).toBe(simulator.preemptions_pr);
    expect(blocks(COLORS.blue) + blocks(COLORS.orange)).toBe(simulator.preemptions_main);
  });

  it("uses the same colours as the stylesheet", () => {
    for (const [name, hex] of [["post", COLORS.blue], ["note", COLORS.orange], ["merged", COLORS.green], ["reading", COLORS.violet], ["lab", COLORS.magenta]]) {
      expect(css).toContain(`--c-${name}: ${hex};`);
    }
  });

  it("makes a valid standalone SVG for share cards", () => {
    const svg = drawingSvg(drawingFor("spec-decode-preemption")!, 1200, 150);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="150"/);
    expect(svg).toContain("stroke-dasharray");
  });
});

describe("note marks", () => {
  it("are set on every published note", () => {
    for (const n of getNotes().filter((n) => !n.draft)) expect(n.mark, n.slug).toBeTruthy();
  });
});
