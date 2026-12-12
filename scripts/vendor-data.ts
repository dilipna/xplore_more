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
};

function git(...args: string[]): Buffer {
  return execFileSync("git", args, { maxBuffer: 64 * 1024 * 1024 });
}

function ghFile(repo: string, commit: string, path: string): Buffer {
  const b64 = execFileSync(
    "gh",
    ["api", `repos/${repo}/contents/${path}?ref=${commit}`, "--jq", ".content"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  return Buffer.from(b64.replace(/\s+/g, ""), "base64");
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
  repo: string,
  commit: string,
  note: string,
  files: Array<{ key: string; path: string; source: Buffer; out?: Buffer; derived?: string; sourceExt?: string }>,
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
    };
  }
  const manifest = { set, repo, commit, note, files: entries };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`${set}: ${files.length} files from ${repo}@${commit.slice(0, 7)}`);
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
  site.engine.repo,
  engineCommit,
  "Offline eval results of the XploreMore news engine. Relevance labels were AI-judged, not human-audited.",
  engineFiles.map(([key, path]) => ({ key, path, source: git("show", `${engineCommit}:${path}`) })),
);

// --- llm-serving-case-studies --------------------------------------------------------------
const CASES = { repo: "dilipna/llm-serving-case-studies", commit: "242197267e1f0a2f8178a79e567f36b6d0af3ea1" };
writeSet(
  "serving",
  CASES.repo,
  CASES.commit,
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
  WIRE.repo,
  WIRE.commit,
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
