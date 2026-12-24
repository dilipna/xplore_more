"use client";

import { useState, type PointerEvent } from "react";
import { AXIS_TEXT, KeyLine, TableView, Tooltip, linearScale, niceAxis, useMeasuredWidth } from "./kit";

export type Cell = { median: number; min: number; max: number };
export type SweepRow = { cache: boolean; seqs: number; level: number; ttft95: Cell; tpot: Cell; tok: Cell; goodput: Cell };

const LEVELS = [1, 2, 4, 8, 16];
const SERIES = [
  { seqs: 8, color: "var(--viz-2)" },
  { seqs: 32, color: "var(--viz-1)" },
  { seqs: 128, color: "var(--viz-3)" },
];
const PANELS = [
  { key: "tpot", title: "Time per output token, p50", unit: "ms", better: "lower is better" },
  { key: "tok", title: "Output throughput", unit: "tok/s", better: "higher is better" },
  { key: "ttft95", title: "Time to first token, p95", unit: "ms", better: "lower is better", slo: 500 },
  { key: "goodput", title: "Goodput: requests/s within TTFT p95 ≤ 500 ms", unit: "req/s", better: "higher is better" },
] as const;

function Panel({ rows, panel, cache }: { rows: SweepRow[]; panel: (typeof PANELS)[number]; cache: boolean }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>(300);
  const [hover, setHover] = useState<number | null>(null);
  const m = { top: 10, right: 12, bottom: 26, left: 44 };
  const height = 190;
  const data = rows.filter((r) => r.cache === cache);
  const max = Math.max(...data.map((r) => r[panel.key].max), "slo" in panel ? panel.slo * 1.1 : 0);
  const ticks = niceAxis(max, 4);
  const y = linearScale([0, ticks.at(-1)!], [height - m.bottom, m.top]);
  const x = (i: number) => m.left + ((width - m.left - m.right) * i) / (LEVELS.length - 1);
  const get = (seqs: number, level: number) => data.find((r) => r.seqs === seqs && r.level === level)?.[panel.key];
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setHover(Math.max(0, Math.min(LEVELS.length - 1, Math.round(((px - m.left) / (width - m.left - m.right)) * (LEVELS.length - 1)))));
  };
  return (
    <div ref={ref} className="relative">
      <p className="text-[0.78rem] font-semibold text-ink">{panel.title}</p>
      <p className="text-[0.68rem] text-muted">
        {panel.unit}, {panel.better}
      </p>
      <svg width={width} height={height} role="img" aria-label={`${panel.title} by concurrency for max_num_seqs 8, 32 and 128`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} className="block touch-pan-y">
        {ticks.map((t) => (
          <g key={t} aria-hidden>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={m.left - 6} y={y(t)} dy="0.35em" textAnchor="end" className={AXIS_TEXT}>
              {t >= 1000 ? `${t / 1000}k` : t}
            </text>
          </g>
        ))}
        {"slo" in panel ? (
          <g aria-hidden>
            <line x1={m.left} x2={width - m.right} y1={y(panel.slo)} y2={y(panel.slo)} stroke="var(--ink)" />
            <text x={m.left + 4} y={y(panel.slo) - 4} className={AXIS_TEXT}>
              target 500 ms
            </text>
          </g>
        ) : null}
        {LEVELS.map((l, i) => (
          <text key={l} x={x(i)} y={height - 8} textAnchor="middle" className={AXIS_TEXT} aria-hidden>
            {l}
          </text>
        ))}
        {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={height - m.bottom} stroke="var(--line-strong)" aria-hidden /> : null}
        {SERIES.map((s) => (
          <g key={s.seqs} aria-hidden>
            {LEVELS.map((l, i) => {
              const c = get(s.seqs, l);
              return c ? <line key={l} x1={x(i)} x2={x(i)} y1={y(c.min)} y2={y(c.max)} stroke={s.color} strokeWidth={1.5} strokeOpacity={0.5} /> : null;
            })}
            <path d={LEVELS.map((l, i) => `${i ? "L" : "M"}${x(i)},${y(get(s.seqs, l)?.median ?? 0)}`).join("")} fill="none" stroke={s.color} strokeWidth={2} />
            {LEVELS.map((l, i) => (
              <circle key={l} cx={x(i)} cy={y(get(s.seqs, l)?.median ?? 0)} r={3.5} fill={s.color} stroke="var(--surface)" strokeWidth={1.5} />
            ))}
          </g>
        ))}
      </svg>
      {hover !== null ? (
        <Tooltip x={x(hover)} y={m.top + 40} width={width}>
          <div className="text-muted">{LEVELS[hover]} concurrent users</div>
          {SERIES.map((s) => (
            <div key={s.seqs} className="flex justify-between gap-3">
              <span>
                <KeyLine color={s.color} />
                max_num_seqs={s.seqs}
              </span>
              <span className="font-mono font-semibold">{get(s.seqs, LEVELS[hover]!)?.median.toFixed(panel.unit === "req/s" ? 2 : 0)}</span>
            </div>
          ))}
        </Tooltip>
      ) : null}
    </div>
  );
}

export function SweepPanels({ rows }: { rows: SweepRow[] }) {
  const [cache, setCache] = useState(true);
  return (
    <div className="rounded-xl border border-line bg-surface p-4 font-sans sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] text-muted">
          {SERIES.map((s) => (
            <li key={s.seqs}>
              <KeyLine color={s.color} />
              max_num_seqs = {s.seqs}
            </li>
          ))}
        </ul>
        <div role="radiogroup" aria-label="Prefix caching" className="inline-flex rounded-md border border-line p-0.5 text-[0.78rem]">
          {[true, false].map((v) => (
            <button key={String(v)} type="button" role="radio" aria-checked={cache === v} onClick={() => setCache(v)} className={`rounded px-2.5 py-1 ${cache === v ? "bg-accent-soft font-medium text-ink" : "text-muted hover:text-ink"}`}>
              prefix caching {v ? "on" : "off"}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {PANELS.map((p) => (
          <Panel key={p.key} rows={rows} panel={p} cache={cache} />
        ))}
      </div>
      <p className="mt-2 text-[0.72rem] text-muted">x axis: concurrent users (closed loop). Points are medians of three fresh-server runs; thin bars span the three.</p>
      <TableView
        caption="Serving sweep, medians of three runs"
        columns={["Prefix cache", "max_num_seqs", "Users", "TTFT p95 ms", "TPOT p50 ms", "tok/s", "goodput req/s"]}
        rows={rows.map((r) => [r.cache ? "on" : "off", r.seqs, r.level, r.ttft95.median.toFixed(0), r.tpot.median.toFixed(1), r.tok.median.toFixed(0), r.goodput.median.toFixed(2)])}
      />
    </div>
  );
}
