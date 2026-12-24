// Copies the source data behind every number on the blog into content/data/, pinned to a
// commit, and writes a manifest with sha256 hashes. Posts never hand-type a headline number:
// <Metric> reads these files, and a unit test re-hashes them against the manifest.
//
// Maintainer script: needs `git` (with the engine remote fetched) and an authenticated `gh`.
// Usage: node scripts/vendor-data.ts

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { site } from "../src/site.config.ts";

const OUT = join(import.meta.dirname, "..", "content", "data");
const sha256 = (buf: Buffer | string) => createHash("sha256").update(buf).digest("hex");

type Entry = {
  path: string;
  file: string;
  sha256: string;
  source_sha256: string;
  source_file?: string;
  derived?: string;
  url?: string;
  url_label?: string;
  lines?: Record<string, number>;
};

function git(...args: string[]): Buffer {
  return execFileSync("git", args, { maxBuffer: 64 * 1024 * 1024 });
}

function ghFile(repo: string, commit: string, path: string): Buffer {
  const b64 = gh(["api", `repos/${repo}/contents/${path}?ref=${commit}`, "--jq", ".content"]);
  return Buffer.from(b64.replace(/\s+/g, ""), "base64");
}

/** `gh` with a few retries: this is dozens of small requests and any one can hit a blip. */
function gh(args: string[]): string {
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    } catch (err) {
      if (attempt >= 4) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 2000);
    }
  }
}

/** Parses "### Tool (N runs)" sections of markdown tables into JSON keyed by tool, then metric. */
function parseComparisonTables(md: string) {
  const tools: Record<string, { runs: number; metrics: Record<string, Record<string, number>> }> = {};
  let current: string | null = null;
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^###\s+(.+?)\s+\((\d+) runs?\)\s*$/.exec(line);
    if (heading) {
      current = heading[1]!;
      tools[current] = { runs: Number(heading[2]), metrics: {} };
      continue;
    }
    if (!current || !line.startsWith("|") || /^\|\s*(metric|-)/.test(line)) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length !== 5) continue;
    const num = (s: string) => Number(s.replace(/%$/, "").replace(/^\+/, ""));
    const [metric, reported, wire, gapMean, gapWorst] = cells as [string, string, string, string, string];
    tools[current]!.metrics[metric] = {
      reported: num(reported),
      wire: num(wire),
      gap_mean_pct: num(gapMean),
      gap_worst_pct: num(gapWorst),
    };
  }
  if (Object.keys(tools).length === 0) throw new Error("no comparison tables parsed");
  return tools;
}

function writeSet(
  set: string,
  from: { repo: string; commit: string } | { origin: { label: string; url: string } },
  note: string,
  files: Array<
    { key: string; path: string; source: Buffer; out?: Buffer; sourceExt?: string } & Pick<
      Entry,
      "derived" | "url" | "url_label" | "lines"
    >
  >,
) {
  const dir = join(OUT, set);
  mkdirSync(dir, { recursive: true });
  const entries: Record<string, Entry> = {};
  for (const f of files) {
    const out = f.out ?? f.source;
    const file = `${f.key}.json`;
    JSON.parse(out.toString("utf8")); // must be valid JSON
    writeFileSync(join(dir, file), out);
    // Derived files keep their source next to them, so a receipt can link to the exact row.
    const sourceFile = f.out && f.sourceExt ? `${f.key}.source${f.sourceExt}` : undefined;
    if (sourceFile) writeFileSync(join(dir, sourceFile), f.source);
    entries[f.key] = {
      path: f.path,
      file,
      sha256: sha256(out),
      source_sha256: sha256(f.source),
      ...(sourceFile ? { source_file: sourceFile } : {}),
      ...(f.derived ? { derived: f.derived } : {}),
      ...(f.url ? { url: f.url, url_label: f.url_label } : {}),
      ...(f.lines ? { lines: f.lines } : {}),
    };
  }
  const manifest = { set, ...from, note, files: entries };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`${set}: ${files.length} files from ${"repo" in from ? `${from.repo}@${from.commit.slice(0, 7)}` : from.origin.label}`);
}

// --- the news engine, frozen at the commit the engine-v1 tag points to ---------------------
const ENGINE_COMMIT = "652ae1c";
const engineCommit = git("rev-parse", `${ENGINE_COMMIT}^{commit}`).toString().trim();
const engineFiles = [
  ["search", "evals/search/results_v1.json"],
  ["search-baseline", "evals/search/baseline_v1.json"],
  ["clustering", "evals/clustering/results_v1.json"],
  ["problems", "evals/problems/results_v1.json"],
  ["feed", "evals/feed/results_v1.json"],
  ["links", "evals/links/results_v1.json"],
] as const;
writeSet(
  "xploremore",
  { repo: site.engine.repo, commit: engineCommit },
  "Offline eval results of the XploreMore news engine. Relevance labels were AI-judged, not human-audited.",
  engineFiles.map(([key, path]) => ({ key, path, source: git("show", `${engineCommit}:${path}`) })),
);

// --- llm-serving-case-studies --------------------------------------------------------------
const CASES = { repo: "dilipna/llm-serving-case-studies", commit: "242197267e1f0a2f8178a79e567f36b6d0af3ea1" };
writeSet(
  "serving",
  CASES,
  "Model outputs and chart data from the AIBrix routing study and the benchmark audit.",
  [
    { key: "lag-model", path: "aibrix-routing/model/lag_model.json" },
    { key: "stall-gaps", path: "benchmark-audit/chart/stall_gaps.json" },
  ].map((f) => ({ ...f, source: ghFile(CASES.repo, CASES.commit, f.path) })),
);

// --- llm-bench-wire-audit: markdown tables parsed to JSON ----------------------------------
const WIRE = { repo: "dilipna/llm-bench-wire-audit", commit: "a02bc8c77d65ba96d7c932be6bbb7e929c1db4ec" };
writeSet(
  "wire-audit",
  WIRE,
  "What each benchmark tool reported versus what the proxy saw on the wire, means over repeated runs.",
  [
    { key: "clean", path: "results/clean_comparison.md" },
    { key: "stall", path: "results/stall_comparison.md" },
  ].map((f) => {
    const source = ghFile(WIRE.repo, WIRE.commit, f.path);
    const out = Buffer.from(JSON.stringify(parseComparisonTables(source.toString("utf8")), null, 2) + "\n");
    return { ...f, source, out, sourceExt: ".md", derived: "markdown tables parsed to JSON by scripts/vendor-data.ts" };
  }),
);

// --- Furnace4LLM: GPU experiments on one RTX 3050 Ti laptop (4 GB) ---------------------------
const FURNACE = { repo: "dilipna/Furnace4LLM", commit: "61e38904571cb3c7433e277873346fbecaa73033" };
const furnace = (path: string) => ghFile(FURNACE.repo, FURNACE.commit, path);
const PREFIX_RUNS = "experiments/prefix-cache/runs/2026-10-19-small-model-v2";
const PRESSURE = "experiments/gpu-pressure/runs/2026-12-04-smoke";

/** One measured TTFT per request, per condition and run, from the raw request logs. */
function prefixRequests(): Buffer {
  const tree = JSON.parse(gh(["api", `repos/${FURNACE.repo}/git/trees/${FURNACE.commit}?recursive=1`])) as {
    tree: Array<{ path: string }>;
  };
  const re = new RegExp(`^${PREFIX_RUNS}/r(\\d)-([ABCD])-attempt\\d/measured/[0-9a-f]+/requests\\.jsonl$`);
  const out: Record<string, number[][]> = { A: [], B: [], C: [], D: [] };
  for (const { path } of tree.tree) {
    const m = re.exec(path);
    if (!m) continue;
    const rows = furnace(path).toString("utf8").trim().split("\n").map((l) => JSON.parse(l) as { ok: boolean; ttft_ms: number });
    if (rows.length !== 60 || rows.some((r) => !r.ok)) throw new Error(`unexpected request log: ${path}`);
    out[m[2]!]![Number(m[1]) - 1] = rows.map((r) => Number(r.ttft_ms.toFixed(1)));
  }
  if (Object.values(out).some((runs) => runs.length !== 3)) throw new Error("expected three runs per condition");
  return Buffer.from(JSON.stringify({ unit: "ms", runs_per_condition: 3, requests_per_run: 60, ttft_ms: out }) + "\n");
}

/** The KV cache lines vLLM itself logged, as numbers, with the source line of each. */
function kvLog(source: Buffer) {
  const lines = source.toString("utf8").replace(/\x1b\[[0-9;]*m/g, "").split(/\r?\n/);
  const find = (re: RegExp) => {
    const i = lines.findIndex((l) => re.test(l));
    if (i < 0) throw new Error(`kv log: no line matches ${re}`);
    return { value: Number(re.exec(lines[i]!)![1]!.replace(/,/g, "")), line: i + 1 };
  };
  const gib = find(/Available KV cache memory: ([\d.]+) GiB/);
  const tokens = find(/GPU KV cache size: ([\d,]+) tokens/);
  return {
    out: Buffer.from(JSON.stringify({ available_gib: gib.value, kv_tokens: tokens.value }, null, 2) + "\n"),
    lines: { "/available_gib": gib.line, "/kv_tokens": tokens.line },
  };
}
const logA = furnace(`${PREFIX_RUNS}/r1-A-attempt1/runtime-excerpt.txt`);
const logB = furnace(`${PRESSURE}/server.log`);
const pressureReport = furnace(`${PRESSURE}/measured/e42967da9a53/report.md`);
const pressure = (() => {
  const md = pressureReport.toString("utf8").split(/\r?\n/);
  const out: Record<string, number> = {};
  const lines: Record<string, number> = {};
  for (const level of [1, 4, 16]) {
    // "| level | rep | GPU used max (MiB) | KV max (%) | ..." in the pressure table.
    const i = md.findIndex((l) => new RegExp(`^\\| ${level} \\| 0 \\| \\d{4}\\.\\d+ \\| [\\d.]+ \\|`).test(l));
    out[`c${level}_kv_max_pct`] = Number(md[i]!.split("|")[4]!.trim());
    lines[`/c${level}_kv_max_pct`] = i + 1;
  }
  return { out: Buffer.from(JSON.stringify(out, null, 2) + "\n"), lines };
})();
const PARSED = "parsed by scripts/vendor-data.ts";
writeSet(
  "furnace",
  FURNACE,
  "vLLM experiments on one 4 GB laptop GPU (RTX 3050 Ti): prefix caching, KV cache size, and a serving sweep.",
  [
    { key: "prefix-results", path: "experiments/prefix-cache/results.json", source: furnace("experiments/prefix-cache/results.json") },
    (() => {
      const source = furnace("experiments/prefix-cache/results.md");
      return { key: "prefix-requests", path: "experiments/prefix-cache/results.md", source, out: prefixRequests(), derived: `raw request logs of the 12 measured runs, ${PARSED}` };
    })(),
    { key: "sweep", path: "bench/results/2026-10-06/rq4/rq4.json", source: furnace("bench/results/2026-10-06/rq4/rq4.json") },
    { key: "kv-log-a", path: `${PREFIX_RUNS}/r1-A-attempt1/runtime-excerpt.txt`, source: logA, ...kvLog(logA), derived: `vLLM log lines ${PARSED}` },
    { key: "kv-log-b", path: `${PRESSURE}/server.log`, source: logB, ...kvLog(logB), derived: `vLLM log lines ${PARSED}` },
    { key: "kv-occupancy", path: `${PRESSURE}/measured/e42967da9a53/report.md`, source: pressureReport, ...pressure, derived: `table rows ${PARSED}` },
  ],
);

// --- numbers I reported in pull requests, read from the PR descriptions ---------------------
function prBody(repo: string, n: number): string {
  return gh(["pr", "view", String(n), "--repo", repo, "--json", "body", "--jq", ".body"]).replace(/\r\n/g, "\n");
}
function grab(body: string, re: RegExp): number[] {
  const m = re.exec(body);
  if (!m) throw new Error(`PR body no longer matches ${re}`);
  return m.slice(1).map((x) => Number(x.replace(/,/g, "")));
}
const vllm = prBody("vllm-project/vllm", 63079);
const [simMain, simPr] = grab(vllm, /current `main`: (\d+) → (\d+)/);
const [mainTok, mainTokLo, mainTokHi, mainPre] = grab(vllm, /\| `main` \| 2 \| ([\d.]+) \(([\d.]+)–([\d.]+)\) \| ([\d.]+)/);
const [prTok, prTokLo, prTokHi, prPre] = grab(vllm, /\| this PR \| 3 \| ([\d.]+) \(([\d.]+)–([\d.]+)\) \| ([\d.]+)/);
const oumi = prBody("oumi-ai/oumi", 2774);
if (!/\| main, 30 conversations \| 30 \| ten at 0\.0, ten at 2\.0, ten at 4\.0 \|/.test(oumi)) throw new Error("oumi#2774 table changed");
if (!/\| this PR, 30 conversations \| 9 \| 0\.0 ×3, 60\.1 ×3, 120\.1 ×3 \|/.test(oumi)) throw new Error("oumi#2774 table changed");
const json = (o: unknown) => Buffer.from(JSON.stringify(o, null, 2) + "\n");
writeSet(
  "pull-requests",
  { origin: { label: "pull request descriptions", url: "https://github.com/pulls?q=is%3Apr+author%3Adilipna" } },
  "Results I reported in my own pull requests, read from their descriptions.",
  [
    {
      key: "vllm-63079",
      path: "pull/63079",
      source: Buffer.from(vllm),
      sourceExt: ".md",
      out: json({
        simulator: { scenarios: 48, preemptions_main: simMain, preemptions_pr: simPr, change: (simPr! - simMain!) / simMain! },
        gpu: {
          main: { runs: 2, tok_s: { mean: mainTok, lo: mainTokLo, hi: mainTokHi }, preemptions: mainPre },
          pr: { runs: 3, tok_s: { mean: prTok, lo: prTokLo, hi: prTokHi }, preemptions: prPre },
          tok_s_change: (prTok! - mainTok!) / mainTok!,
          preemptions_change: (prPre! - mainPre!) / mainPre!,
        },
      }),
      derived: `numbers in the PR description, ${PARSED}`,
      url: "https://github.com/vllm-project/vllm/pull/63079",
      url_label: "the description of vllm-project/vllm#63079",
    },
    {
      key: "oumi-2774",
      path: "pull/2774",
      source: Buffer.from(oumi),
      sourceExt: ".md",
      out: json({
        limit_per_minute: 3,
        conversations: 30,
        window_s: 125,
        main: [...Array(10).fill(0), ...Array(10).fill(2), ...Array(10).fill(4)],
        pr: [0, 0, 0, 60.1, 60.1, 60.1, 120.1, 120.1, 120.1],
      }),
      derived: `arrival times in the PR description, ${PARSED}`,
      url: "https://github.com/oumi-ai/oumi/pull/2774",
      url_label: "the description of oumi-ai/oumi#2774",
    },
  ],
);

// --- model shapes, from each model's own config.json at a pinned revision -------------------
const MODELS: Array<[name: string, id: string, revision: string]> = [
  ["Qwen2.5 0.5B", "Qwen/Qwen2.5-0.5B-Instruct", "7ae557604adf67be50417f59c2c2f167def9a775"],
  ["Qwen3 0.6B", "Qwen/Qwen3-0.6B", "c1899de2"],
  ["Mistral 7B v0.3", "mistralai/Mistral-7B-Instruct-v0.3", "c170c708"],
  ["Llama 3.1 8B", "unsloth/Meta-Llama-3.1-8B-Instruct", "a2856192"],
  ["Qwen3 8B", "Qwen/Qwen3-8B", "b968826d"],
  ["Llama 3.3 70B", "unsloth/Llama-3.3-70B-Instruct", "99cd0d2c"],
  ["Qwen2.5 72B", "Qwen/Qwen2.5-72B-Instruct", "495f3936"],
];
async function hf(url: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return (await r.json()) as Record<string, unknown>;
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise((ok) => setTimeout(ok, attempt * 2000));
    }
  }
}
const models = [];
for (const [name, id, rev] of MODELS) {
  const api = await hf(`https://huggingface.co/api/models/${id}`);
  const sha = api.sha as string;
  if (!sha.startsWith(rev)) throw new Error(`${id} moved from ${rev} to ${sha}; review and re-pin`);
  const c = await hf(`https://huggingface.co/${id}/raw/${sha}/config.json`);
  const heads = c.num_attention_heads as number;
  const params = Object.values((api.safetensors as { parameters: Record<string, number> }).parameters).reduce((a, b) => a + b, 0);
  models.push({
    name,
    id,
    revision: sha,
    layers: c.num_hidden_layers as number,
    heads,
    kv_heads: c.num_key_value_heads as number,
    head_dim: (c.head_dim as number | undefined) ?? (c.hidden_size as number) / heads,
    params,
    max_context: c.max_position_embeddings as number,
  });
}
writeSet(
  "models",
  { origin: { label: "model configs on Hugging Face", url: "https://huggingface.co" } },
  "Layer, head and parameter counts from each model's config.json and safetensors metadata, at pinned revisions.",
  [
    {
      key: "configs",
      path: "config.json",
      source: json(models),
      url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/blob/7ae557604adf67be50417f59c2c2f167def9a775/config.json",
      url_label: "each model's config.json on Hugging Face",
    },
  ],
);
