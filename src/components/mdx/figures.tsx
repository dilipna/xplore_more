// Server-side figure wrappers: read vendored data at build time, hand plain numbers to the
// client charts, and caption every figure with a link to the exact source file and commit.

import { CiDotChart, type CiRow } from "../charts/ci-dot-chart";
import { GapColumns } from "../charts/gap-columns";
import { LagSimulator } from "../charts/lag-simulator";
import { ScoreTimeline } from "../charts/score-timeline";
import { N_STEPS, lagCurve } from "@/lib/lag-model";
import { formatNumber, loadSource, numberAt, receipt } from "@/lib/receipts";
import { Figure } from "./callouts";

function SourceLink({ src, path = "" }: { src: string; path?: string }) {
  const r = receipt(src, path);
  return (
    <a href={r.url} className="font-mono text-[0.78rem]">
      {r.label}
    </a>
  );
}

const SEARCH_SYSTEMS: Array<{ key: string; label: string; note?: string; highlight?: boolean }> = [
  { key: "fts", label: "Postgres full-text search" },
  { key: "bm25", label: "BM25 (offline)" },
  { key: "dense", label: "Dense (bge-small)" },
  { key: "hybrid", label: "Hybrid RRF (FTS + dense)", note: "What the engine serves.", highlight: true },
  { key: "rrf_bm25_dense", label: "RRF (BM25 + dense)" },
  { key: "rerank", label: "Hybrid + LambdaMART", note: "Out-of-fold, 5 folds × 5 repeats. Not shipped." },
];

export function SearchEvalChart({ metric = "ndcg@10" }: { metric?: "ndcg@10" | "recall@10" | "recall@50" | "mrr" }) {
  const src = "xploremore/search";
  const rows: CiRow[] = SEARCH_SYSTEMS.map((s) => ({
    ...s,
    mean: numberAt(src, `/summary/${s.key}/${metric}/mean`).value,
    lo: numberAt(src, `/summary/${s.key}/${metric}/lo`).value,
    hi: numberAt(src, `/summary/${s.key}/${metric}/hi`).value,
  }));
  const queries = numberAt(src, "/queries").value;
  const lo = Math.floor(Math.min(...rows.map((r) => r.lo)) * 20) / 20;
  const hi = Math.ceil(Math.max(...rows.map((r) => r.hi)) * 20) / 20;
  const label = metric === "mrr" ? "MRR" : metric.replace("ndcg", "nDCG").replace("recall", "Recall");
  return (
    <Figure
      caption={
        <>
          {label} on {queries} queries, with 95% percentile-bootstrap intervals over queries. Relevance labels were judged
          by an AI assistant and have not been human-audited. Source: <SourceLink src={src} path={`/summary/hybrid/${metric}`} />
        </>
      }
    >
      <CiDotChart rows={rows} title={`${label} by retrieval system`} metric={label} domain={[lo, hi]} />
    </Figure>
  );
}

const QUERY_TYPES = ["entity", "topical", "event", "question", "tail"] as const;

export function QueryTypeTable() {
  const src = "xploremore/search";
  const systems = ["fts", "dense", "hybrid", "rerank"] as const;
  const head = { fts: "FTS", dense: "Dense", hybrid: "Hybrid", rerank: "+ LambdaMART" };
  return (
    <Figure
      caption={
        <>
          nDCG@10 by query type. Small groups (n = 4 to 7) make the per-type numbers noisy; read the direction, not the
          decimals. Source: <SourceLink src={src} path="/ndcg@10_by_query_type" />
        </>
      }
    >
      <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Table">
        <table className="w-full border-collapse font-sans text-[0.85rem] tnum">
          <thead>
            <tr className="border-b border-line-strong text-left text-muted">
              <th scope="col" className="px-3 py-2 font-semibold">Query type</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">n</th>
              {systems.map((s) => (
                <th key={s} scope="col" className="px-3 py-2 text-right font-semibold">
                  {head[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {QUERY_TYPES.map((t) => {
              const vals = systems.map((s) => numberAt(src, `/ndcg@10_by_query_type/${t}/${s}`).value);
              const best = Math.max(...vals);
              return (
                <tr key={t} className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-1.5 text-left font-normal capitalize text-ink">
                    {t === "question" ? "Natural-language question" : t}
                  </th>
                  <td className="px-3 py-1.5 text-right text-muted">{numberAt(src, `/ndcg@10_by_query_type/${t}/n`).value}</td>
                  {vals.map((v, i) => (
                    <td key={systems[i]} className={`px-3 py-1.5 text-right font-mono ${v === best ? "font-semibold text-ink" : "text-muted"}`}>
                      {v.toFixed(3)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Figure>
  );
}

export function StallGapChart() {
  const src = "serving/stall-gaps";
  const { json } = loadSource(src);
  const d = json as { gaps_ms: number[]; stall_gap_index: number; median_gap_before_stall_ms: number; req: number };
  return (
    <Figure
      caption={
        <>
          Gaps between consecutive streamed tokens of one response (request {d.req}) in a run where the server paused once
          mid-stream. Measured on the wire by a proxy, not reported by a tool. Source:{" "}
          <SourceLink src={src} path="/gaps_ms" />
        </>
      }
    >
      <GapColumns
        gaps={d.gaps_ms}
        highlight={d.stall_gap_index}
        median={d.median_gap_before_stall_ms}
        title="Inter-token gaps of one streamed response, in milliseconds"
      />
    </Figure>
  );
}

export function RouterLagSimulator() {
  const curves = Object.fromEntries(["5", "1", "0.05"].map((s) => [s, lagCurve(N_STEPS, Number(s))]));
  return (
    <Figure
      caption={
        <>
          A model of the merged code&apos;s rules on a synthetic stream (50 requests/s; the slowed pod&apos;s queue time
          goes from 0.05 s to 2 s; the other pod scores 0.5 s), not a cluster measurement. Computed by a TypeScript port of
          the model that is tested against the Python original&apos;s output:{" "}
          <SourceLink src="serving/lag-model" path="/lag_table" />
        </>
      }
    >
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
        <LagSimulator ns={N_STEPS} curves={curves} />
      </div>
    </Figure>
  );
}

export function ScoreTimelineChart() {
  const src = "serving/lag-model";
  const { json } = loadSource(src);
  const points = (json as { timeline_n_100000: Array<{ t: number; lifetime: number; recent: number | null }> }).timeline_n_100000;
  return (
    <Figure
      caption={
        <>
          The slowed pod&apos;s routing score at each 5 s scrape, after it had served 100,000 requests. Model output, not a
          measurement. Source: <SourceLink src={src} path="/timeline_n_100000" />
        </>
      }
    >
      <ScoreTimeline points={points} title="Routing score of the slowed pod over time, under both rules" />
    </Figure>
  );
}

type WireRow = { reported: number; wire: number; gap_mean_pct: number; gap_worst_pct: number };

/** What each tool reported against what the proxy saw on the wire. Gaps of 5% or more stand out. */
export function WireTable({
  run,
  tools,
  metrics,
}: {
  run: "clean" | "stall";
  tools?: string[];
  metrics?: string[];
}) {
  const src = `wire-audit/${run}`;
  const { json } = loadSource(src);
  const data = json as Record<string, { runs: number; metrics: Record<string, WireRow> }>;
  const toolNames = tools ?? Object.keys(data);
  return (
    <Figure
      caption={
        <>
          Means over {toolNames.map((t) => `${data[t]?.runs ?? "?"} ${t} runs`).join(", ")}. &ldquo;Wire&rdquo; is what a
          proxy between the tool and the server recorded for the same requests. Source:{" "}
          <SourceLink src={src} path={`/${toolNames[0]}/metrics`} />
        </>
      }
    >
      <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Table">
        <table className="w-full border-collapse font-sans text-[0.85rem] tnum">
          <thead>
            <tr className="border-b border-line-strong text-left text-muted">
              <th scope="col" className="px-3 py-2 font-semibold">Tool</th>
              <th scope="col" className="px-3 py-2 font-semibold">Metric</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Tool reported</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">On the wire</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Gap</th>
            </tr>
          </thead>
          <tbody>
            {toolNames.flatMap((tool) => {
              const t = data[tool];
              if (!t) throw new Error(`<WireTable>: no tool "${tool}" in ${src}`);
              const names = metrics ?? Object.keys(t.metrics);
              return names.map((metric, i) => {
                const r = t.metrics[metric];
                if (!r) throw new Error(`<WireTable>: no metric "${metric}" for ${tool} in ${src}`);
                const big = Math.abs(r.gap_mean_pct) >= 5;
                return (
                  <tr key={`${tool}-${metric}`} className={`border-b border-line last:border-0 ${big ? "bg-warn-soft" : ""}`}>
                    <th scope="row" className="px-3 py-1.5 text-left font-normal text-muted">
                      {i === 0 ? tool : <span className="sr-only">{tool}</span>}
                    </th>
                    <td className="px-3 py-1.5 text-ink">{metric}</td>
                    <td className="px-3 py-1.5 text-right font-mono text-ink">{formatNumber(r.reported, { digits: 2 })}</td>
                    <td className="px-3 py-1.5 text-right font-mono text-ink">{formatNumber(r.wire, { digits: 2 })}</td>
                    <td className={`px-3 py-1.5 text-right font-mono ${big ? "font-semibold text-warn" : "text-muted"}`}>
                      {formatNumber(r.gap_mean_pct, { digits: 1, signed: true })}%
                    </td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
    </Figure>
  );
}
