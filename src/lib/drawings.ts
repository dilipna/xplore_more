// One strip per post, drawn at build time from the data behind that post. Shapes are plain SVG
// paths, so the same drawing works in a page and in the share card. A post without an entry here
// simply has no strip.

import { getContributions } from "./oss";
import { loadSource } from "./receipts";
import { getResources, KINDS, type Resource } from "./resources";

export const COLORS = {
  blue: "#1a4dff",
  orange: "#d63a00",
  green: "#00854a",
  violet: "#8b2bff",
  magenta: "#d1006c",
  yellow: "#ffd60a",
  sky: "#0077b6",
  gold: "#8a6100",
  ink: "#16191b",
} as const;
const C = COLORS;

export type Shape = { d: string; fill?: string; stroke?: string; width?: number; dash?: string };
export type Drawing = { w: number; h: number; shapes: Shape[]; caption: string };

const W = 960;
const n1 = (v: number) => Number(v.toFixed(1));

/** A run of upright bars as one path. y is the top edge. */
const bars = (list: Array<{ x: number; y: number; w: number; h: number }>, fill: string): Shape => ({
  d: list.filter((b) => b.h > 0).map((b) => `M${n1(b.x)} ${n1(b.y)}h${n1(b.w)}v${n1(b.h)}h${n1(-b.w)}z`).join(""),
  fill,
});

/** Bars standing on the baseline, evenly spaced across the full width. */
function columns(values: number[], max: number, h: number, fill: string, { from = 0, of = values.length, gap = 0.25 } = {}): Shape {
  const pitch = W / of;
  return bars(
    values.map((v, i) => {
      const height = (Math.min(v, max) / max) * h;
      return { x: (from + i) * pitch, y: h - height, w: pitch * (1 - gap), h: height };
    }),
    fill,
  );
}

type Ttft = { ttft_ms: Record<"A" | "B" | "C" | "D", number[][]> };
/** Time to first token, per request, with the same metadata at the end (D) and at the start (C) of the prompt. */
export function metadataRequests() {
  const { ttft_ms } = loadSource("furnace/prefix-requests").json as Ttft;
  return { last: ttft_ms.D.flat(), first: ttft_ms.C.flat() };
}

function kvCache(): Drawing {
  const models = loadSource("models/configs").json as Array<{ name: string; layers: number; kv_heads: number; head_dim: number }>;
  const h = 120;
  const space = 6; // bars left empty between models
  const total = models.reduce((s, m) => s + m.layers, 0) + space * (models.length - 1);
  const top = Math.max(...models.map((m) => m.kv_heads * m.head_dim));
  const fills = [C.magenta, C.orange, C.green, C.sky, C.blue, C.violet, C.magenta];
  let at = 0;
  const shapes = models.map((m, i) => {
    const s = columns(Array(m.layers).fill(m.kv_heads * m.head_dim), top, h, fills[i % fills.length]!, { from: at, of: total, gap: 0.35 });
    at += m.layers + space;
    return s;
  });
  return {
    w: W, h, shapes,
    caption: `What one token costs to remember. One bar per layer, taller when the layer keeps more: ${models.map((m) => m.name).join(", ")}.`,
  };
}

function prefixCache(): Drawing {
  const { last, first } = metadataRequests();
  const h = 120;
  const max = 300;
  const of = last.length + first.length;
  const over = [...last, ...first].filter((v) => v > max).length;
  return {
    w: W, h,
    shapes: [columns(last, max, h, C.blue, { of }), columns(first, max, h, C.orange, { from: last.length, of })],
    caption: `${of} requests, one bar each; taller is a longer wait for the first token. Blue had the metadata at the end of the prompt, orange had it at the top. Bars stop at ${max} ms, and ${over} went past that.`,
  };
}

function evictions(): Drawing {
  const { simulator } = loadSource("pull-requests/vllm-63079").json as { simulator: { scenarios: number; preemptions_main: number; preemptions_pr: number } };
  const { preemptions_main: before, preemptions_pr: after, scenarios } = simulator;
  const rows = 9;
  const h = 120;
  const cols = Math.ceil(before / rows);
  const pitch = W / cols;
  const rowH = h / rows;
  const shapes: Shape[] = [];
  for (let r = 0; r < rows; r++) {
    const count = (n: number) => Math.ceil((n - r) / rows);
    const y = n1((r + 0.5) * rowH);
    const line = (a: number, b: number, stroke: string): Shape => ({
      d: `M${n1(a * pitch)} ${y}H${n1(b * pitch - pitch * 0.25)}`, stroke, width: n1(rowH * 0.72), dash: `${(pitch * 0.75).toFixed(3)} ${(pitch * 0.25).toFixed(3)}`,
    });
    shapes.push(line(0, count(after), C.blue), line(count(after), count(before), C.orange));
  }
  return {
    w: W, h, shapes,
    caption: `One block per eviction, over ${scenarios} simulated scenarios: ${before} with the scheduler as it is. The ${after} in blue are what's left with my fix.`,
  };
}

function goodput(): Drawing {
  type Cell = { median: number };
  const { rows } = loadSource("furnace/sweep").json as { rows: Array<{ config: string; throughput_rps: Cell; goodput_rps: Cell }> };
  const h = 120;
  const max = Math.max(...rows.map((r) => r.throughput_rps.median));
  return {
    w: W, h,
    shapes: [
      columns(rows.map((r) => r.throughput_rps.median), max, h, C.orange, { gap: 0.14 }),
      columns(rows.map((r) => r.goodput_rps.median), max, h, C.blue, { gap: 0.14 }),
    ],
    caption: `${rows.length} ways to run the same server, requests per second. Blue met the latency target. Orange was served too, but late.`,
  };
}

function wireAudit(): Drawing {
  const d = loadSource("serving/stall-gaps").json as { gaps_ms: number[]; stall_gap_index: number };
  const h = 120;
  const total = d.gaps_ms.reduce((s, g) => s + g, 0);
  const scale = (W - 4) / total;
  let t = 0;
  const at = [0, ...d.gaps_ms.map((g) => (t += g))].map((v) => v * scale);
  const tick = (x: number) => ({ x, y: 0, w: 4, h });
  const [from, to] = [at[d.stall_gap_index]!, at[d.stall_gap_index + 1]!];
  return {
    w: W, h,
    shapes: [
      bars([{ x: from + 4, y: 0, w: to - from - 4, h }], C.yellow),
      bars(at.filter((x) => x <= from).map(tick), C.blue),
      bars(at.filter((x) => x > from).map(tick), C.blue),
    ],
    caption: `One streamed answer, left to right in time, a line for every token. The yellow is ${Math.round(d.gaps_ms[d.stall_gap_index]!)} ms in which the server sent nothing.`,
  };
}

function routerLag(): Drawing {
  const points = (loadSource("serving/lag-model").json as { timeline_n_100000: Array<{ t: number; lifetime: number; recent: number | null }> }).timeline_n_100000;
  const h = 120;
  const max = Math.max(...points.map((p) => p.recent ?? 0));
  const end = Math.floor(points.at(-1)!.t / 60);
  return {
    w: W, h,
    shapes: [columns(points.map((p) => p.recent ?? 0), max, h, C.blue), columns(points.map((p) => p.lifetime), max, h, C.orange)],
    caption: `A pod slows down, seen every 5 seconds. Blue is its score over recent requests. Orange is the lifetime average the router trusted, still creeping up ${end} minutes later. From the model in this post, not a cluster.`,
  };
}

function hybridSearch(): Drawing {
  type PerQuery = Record<string, { "ndcg@10": number }>;
  const q = (loadSource("xploremore/search").json as { per_query: Record<"fts" | "hybrid", PerQuery> }).per_query;
  const rows = Object.keys(q.fts)
    .map((k) => ({ fts: q.fts[k]!["ndcg@10"], hybrid: q.hybrid[k]!["ndcg@10"] }))
    .sort((a, b) => b.fts - a.fts || b.hybrid - a.hybrid);
  const h = 120;
  const gap = 0.2;
  return {
    w: W, h,
    shapes: [
      columns(rows.map((r) => (r.hybrid > r.fts ? r.hybrid : 0)), 1, h, C.magenta, { gap }),
      columns(rows.map((r) => (r.hybrid < r.fts ? r.fts : 0)), 1, h, C.yellow, { gap }),
      columns(rows.map((r) => Math.min(r.fts, r.hybrid)), 1, h, C.blue, { gap }),
    ],
    caption: `${rows.length} test queries, one column each; taller is a better top ten. Blue is plain full-text search, pink is what adding embeddings gained, yellow is what it lost.`,
  };
}

function pullRequests(): Drawing {
  const prs = getContributions().filter((c) => c.status === "merged").reverse();
  const h = 120;
  const base = 78;
  const root = (v: number) => Math.sqrt(v);
  const k = Math.min(base / root(Math.max(...prs.map((p) => p.additions))), (h - base - 2) / root(Math.max(...prs.map((p) => p.deletions))));
  const pitch = W / prs.length;
  const w = pitch * 0.82;
  return {
    w: W, h,
    shapes: [
      bars(prs.map((p, i) => ({ x: i * pitch, y: base - root(p.additions) * k, w, h: root(p.additions) * k })), C.green),
      bars(prs.map((p, i) => ({ x: i * pitch, y: base + 2, w, h: root(p.deletions) * k })), C.magenta),
    ],
    caption: `My ${prs.length} merged pull requests in order. Green is lines added, pink is lines removed, on a square-root scale so the small ones still show.`,
  };
}

function feedSources(): Drawing {
  type Side = { lead_counts: Record<string, number> };
  const { before, after } = (loadSource("xploremore/feed").json as { windows: Record<"24h", { before: Side; after: Side }> }).windows["24h"];
  const h = 120;
  const rowH = 54;
  const others = [C.blue, C.magenta, C.green, C.violet, C.sky, C.gold];
  const shapes: Shape[] = [];
  const row = (side: Side, y: number) => {
    const sources = Object.entries(side.lead_counts);
    const stories = sources.reduce((s, [, c]) => s + c, 0);
    const pitch = W / stories;
    let at = 0;
    let next = 0;
    for (const [name, count] of sources) {
      const fill = name === "hacker-news" ? C.orange : others[next++ % others.length]!;
      shapes.push(bars(Array.from({ length: count }, (_, i) => ({ x: (at + i) * pitch, y, w: pitch * 0.9, h: rowH })), fill));
      at += count;
    }
    return { stories, sources: sources.length };
  };
  const top = row(before, 0);
  const bottom = row(after, h - rowH);
  return {
    w: W, h, shapes,
    caption: `The top ${top.stories} stories of one day, a block each, with Hacker News in orange. Above, the ranker's first version: ${top.sources} sources. Below, with a cap on any one source: ${bottom.sources}.`,
  };
}

const DRAWINGS: Record<string, () => Drawing> = {
  "kv-cache-by-hand": kvCache,
  "prefix-cache-prompt-layout": prefixCache,
  "spec-decode-preemption": evictions,
  "goodput-not-throughput": goodput,
  "benchmark-wire-audit": wireAudit,
  "aibrix-router-lag": routerLag,
  "hybrid-search-postgres": hybridSearch,
  "open-source-lessons": pullRequests,
  "xploremore-overview": feedSources,
};

export const drawingSlugs = Object.keys(DRAWINGS);
export const drawingFor = (slug: string): Drawing | undefined => DRAWINGS[slug]?.();

/** The library as a shelf: one spine per item, taller for a longer title, coloured by kind. */
export const KIND_COLORS: Record<Resource["kind"], string> = {
  paper: C.violet, docs: C.blue, article: C.orange, code: C.green, blog: C.magenta, book: C.gold, course: C.sky, talk: C.ink,
};
export function shelf(): Drawing {
  const all = getResources();
  const h = 120;
  const longest = Math.max(...all.map((r) => r.title.length));
  const pitch = W / all.length;
  const spine = (r: Resource) => 34 + (r.title.length / longest) * (h - 34);
  return {
    w: W, h,
    shapes: KINDS.map((kind) =>
      bars(all.flatMap((r, i) => (r.kind === kind ? [{ x: i * pitch, y: h - spine(r), w: pitch * 0.84, h: spine(r) }] : [])), KIND_COLORS[kind]),
    ),
    caption: `${all.length} spines, one for each thing below. Longer titles stand taller.`,
  };
}

/** The drawing as a standalone SVG file, for share cards. */
export function drawingSvg(d: Drawing, width: number, height: number): string {
  const paths = d.shapes
    .map((s) => (s.stroke ? `<path d="${s.d}" fill="none" stroke="${s.stroke}" stroke-width="${s.width}" stroke-dasharray="${s.dash}"/>` : `<path d="${s.d}" fill="${s.fill}"/>`))
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${d.w} ${d.h}" preserveAspectRatio="none">${paths}</svg>`;
}
