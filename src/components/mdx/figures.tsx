// Server-side figure wrappers: read vendored data at build time, hand plain numbers to the
// client charts, and caption every figure with a link to the exact source file and commit.

import { CiDotChart, type CiRow } from "../charts/ci-dot-chart";
import { GapColumns } from "../charts/gap-columns";
import { LagSimulator } from "../charts/lag-simulator";
import { ScoreTimeline } from "../charts/score-timeline";
import { N_STEPS, lagCurve } from "@/lib/lag-model";
import { formatNumber, loadSource, numberAt, receipt } from "@/lib/receipts";
import { Figure } from "./callouts";
import { KvCalculator } from "../explainers/kv-calculator";
import { PrefixCacheLab } from "../explainers/prefix-cache-lab";
import { SchedulerLab } from "../explainers/scheduler-lab";
import { SweepPanels, type Cell, type SweepRow } from "../charts/sweep-panels";
import { TtftStrip } from "../charts/ttft-strip";
import type { ModelShape } from "@/lib/kv-cache";
import { toySweep } from "@/lib/spec-sched";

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
      <div className="overflow-x-auto border border-line" tabIndex={0} role="region" aria-label="Table">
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
      <div className="overflow-x-auto border border-line" tabIndex={0} role="region" aria-label="Table">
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

// ---------------------------------------------------------------------------------------
// LLM inference experiments (Furnace4LLM on an RTX 3050 Ti laptop), PR results, model shapes



export function KvCalculatorFigure() {
  const models = loadSource("models/configs").json as ModelShape[];
  return (
    <Figure
      caption={
        <>
          Shapes from each model&apos;s config.json at a pinned revision. The &ldquo;my server&rdquo; preset is the vLLM run whose
          log reported <SourceLink src="furnace/kv-log-a" path="/kv_tokens" />.
        </>
      }
    >
      <KvCalculator
        models={models}
        measured={{ gib: numberAt("furnace/kv-log-a", "/available_gib").value, tokens: numberAt("furnace/kv-log-a", "/kv_tokens").value }}
      />
    </Figure>
  );
}

export function PrefixCacheFigure() {
  const r = loadSource("furnace/prefix-results").json as Record<"A" | "C" | "D", { p50: number; cache_rate: number }>;
  return (
    <Figure caption={<>Measured values: <SourceLink src="furnace/prefix-results" path="/D/cache_rate" /></>}>
      <PrefixCacheLab measured={{ A: r.A, C: r.C, D: r.D }} />
    </Figure>
  );
}

export function TtftStripFigure() {
  const { ttft_ms } = loadSource("furnace/prefix-requests").json as { ttft_ms: Record<string, number[][]> };
  const label: Record<string, string> = {
    A: "A: no metadata, cache on",
    B: "B: no metadata, cache off",
    C: "C: metadata first",
    D: "D: metadata last",
  };
  return (
    <Figure
      caption={
        <>
          All 720 measured requests: 60 per run, three fresh servers per condition, warmups excluded. Qwen2.5-0.5B on vLLM 0.30.0,
          RTX 3050 Ti laptop GPU, one request at a time, 32 output tokens. Source: <SourceLink src="furnace/prefix-requests" />
        </>
      }
    >
      <TtftStrip rows={["A", "B", "C", "D"].map((k) => ({ key: k, label: label[k]!, runs: ttft_ms[k]! }))} title="Time to first token per request, by prompt layout" />
    </Figure>
  );
}

export function SweepFigure() {
  const { rows } = loadSource("furnace/sweep").json as {
    rows: Array<{ config: string; level: number } & Record<"ttft_p95_ms" | "tpot_p50_ms" | "output_tok_s" | "goodput_rps", Cell>>;
  };
  const data: SweepRow[] = rows.map((r) => {
    const [, cache, seqs] = /^pc-(on|off)_seqs-(\d+)$/.exec(r.config)!;
    const c = (v: Cell) => ({ median: v.median, min: v.min, max: v.max });
    return { cache: cache === "on", seqs: Number(seqs), level: r.level, ttft95: c(r.ttft_p95_ms), tpot: c(r.tpot_p50_ms), tok: c(r.output_tok_s), goodput: c(r.goodput_rps) };
  });
  return (
    <Figure
      caption={
        <>
          Qwen2.5-0.5B on vLLM 0.30.0, RTX 3050 Ti laptop GPU, 60 measured requests per point, three fresh servers each, mean
          input 963 tokens with an 857-token shared prefix. Source: <SourceLink src="furnace/sweep" path="/rows" />
        </>
      }
    >
      <SweepPanels rows={data} />
    </Figure>
  );
}

export function SchedulerFigure() {
  const s = toySweep();
  return (
    <Figure
      caption={
        <>
          Across all {s.settings} settings of these controls where the current policy evicts anything, dropping drafts evicts
          less in {s.fewer}, the same in {s.same} and more in {s.more}; {s.evictA} evictions in total become {s.evictB}. The model
          is tested against the reproducer in the PR.
        </>
      }
    >
      <SchedulerLab />
    </Figure>
  );
}

/** When each request reached the server, before and after the rate-limiter fix. */
export function ArrivalFigure() {
  const d = loadSource("pull-requests/oumi-2774").json as { limit_per_minute: number; window_s: number; main: number[]; pr: number[] };
  const rows = [
    { label: "Before", times: d.main },
    { label: "After", times: d.pr },
  ];
  return (
    <Figure
      caption={
        <>
          30 conversations, a limit of {d.limit_per_minute} requests per minute, 10 workers, a server that answers in 2 s. Arrival
          times from <SourceLink src="pull-requests/oumi-2774" />.
        </>
      }
    >
      <div className="rounded-xl border border-line bg-surface p-4 font-sans">
        {rows.map((r) => {
          const groups = [...new Set(r.times)].map((t) => ({ t, n: r.times.filter((x) => x === t).length }));
          return (
            <div key={r.label} className="mb-3 flex items-center gap-3">
              <span className="w-14 shrink-0 text-[0.78rem] font-medium text-ink">{r.label}</span>
              <div className="relative h-16 flex-1 border-b border-line-strong" role="img" aria-label={`${r.label}: ${groups.map((g) => `${g.n} requests at ${g.t} s`).join(", ")}`}>
                {groups.map((g) => (
                  <div key={g.t} className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${(g.t / d.window_s) * 100}%` }}>
                    <span className="mb-0.5 font-mono text-[0.68rem] text-ink">×{g.n}</span>
                    <span className="w-2.5 rounded-t-sm bg-viz-1" style={{ height: `${g.n * 4}px` }} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <div className="ml-[4.25rem] flex justify-between font-mono text-[0.68rem] text-muted">
          {[0, 30, 60, 90, 120].map((t) => (
            <span key={t}>{t} s</span>
          ))}
        </div>
      </div>
    </Figure>
  );
}

/** Where a request's time goes, for the definitions in the goodput post. */
export function RequestAnatomy() {
  const rows = [
    { label: "Request A", parts: [{ w: 8, kind: "prefill" }, ...Array(10).fill({ w: 4, kind: "decode" })] },
    { label: "Request B", parts: [{ w: 22, kind: "queue" }, { w: 8, kind: "prefill" }, ...Array(10).fill({ w: 4, kind: "decode" })] },
  ];
  const cls: Record<string, string> = { queue: "border border-dashed border-line-strong bg-paper", prefill: "bg-viz-muted", decode: "bg-viz-1" };
  return (
    <Figure caption="A sketch, not a measurement. TTFT covers queueing and prefill; TPOT only covers the gaps between tokens once decoding has started.">
      <div className="rounded-xl border border-line bg-surface p-4 font-sans">
        {rows.map((r) => (
          <div key={r.label} className="mb-2.5 flex items-center gap-3">
            <span className="w-20 shrink-0 text-[0.78rem] text-ink">{r.label}</span>
            <div className="flex h-5 flex-1 gap-[2px]">
              {r.parts.map((p, i) => (
                <span key={i} className={`h-full rounded-sm ${cls[p.kind]}`} style={{ width: `${p.w}%` }} />
              ))}
            </div>
          </div>
        ))}
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.72rem] text-muted">
          <li className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-4 rounded-sm border border-dashed border-line-strong" /> waiting for a slot</li>
          <li className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-4 rounded-sm bg-viz-muted" /> prefill (ends at the first token)</li>
          <li className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-4 rounded-sm bg-viz-1" /> one decoded token per step</li>
        </ul>
      </div>
    </Figure>
  );
}
