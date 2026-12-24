"use client";

import { useState, type PointerEvent } from "react";
import { AXIS_TEXT, LABEL_TEXT, TableView, Tooltip, logScale, useMeasuredWidth } from "./kit";

type Row = { key: string; label: string; runs: number[][] };

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  return s[Math.floor(i)]! + (s[Math.ceil(i)]! - s[Math.floor(i)]!) * (i % 1);
};

/** Every measured request as a dot, on a log scale, one band per condition and run. */
export function TtftStrip({ rows, title }: { rows: Row[]; title: string }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ r: number; run: number; i: number } | null>(null);
  const narrow = width < 520;
  const m = { top: 8, right: 12, bottom: 30, left: narrow ? 112 : 170 };
  const band = 18;
  const rowH = band * 3 + 14;
  const height = m.top + rows.length * rowH + m.bottom;
  const x = logScale([20, 4000], [m.left, width - m.right]);
  const yOf = (r: number, run: number) => m.top + r * rowH + run * band + band / 2;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    let best: typeof hover = null;
    let d = 18 * 18;
    rows.forEach((row, r) =>
      row.runs.forEach((vals, run) =>
        vals.forEach((v, i) => {
          const dd = (x(v) - px) ** 2 + (yOf(r, run) - py) ** 2;
          if (dd < d) {
            d = dd;
            best = { r, run, i };
          }
        }),
      ),
    );
    setHover(best);
  };
  const h = hover ? { row: rows[hover.r]!, v: rows[hover.r]!.runs[hover.run]![hover.i]! } : null;

  return (
    <div ref={ref} className="relative font-sans">
      <svg width={width} height={height} role="img" aria-label={`${title}. Medians: ${rows.map((r) => `${r.label} ${pct(r.runs.flat(), 0.5).toFixed(0)} ms`).join(", ")}.`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} className="block touch-pan-y">
        {[30, 100, 300, 1000, 3000].map((t) => (
          <g key={t} aria-hidden>
            <line x1={x(t)} x2={x(t)} y1={m.top} y2={height - m.bottom} stroke="var(--line)" />
            <text x={x(t)} y={height - 10} textAnchor="middle" className={AXIS_TEXT}>
              {t >= 1000 ? `${t / 1000}s` : `${t} ms`}
            </text>
          </g>
        ))}
        {rows.map((row, r) => (
          <g key={row.key} aria-hidden>
            <text x={m.left - 12} y={m.top + r * rowH + (band * 3) / 2} dy="0.35em" textAnchor="end" className={LABEL_TEXT}>
              {narrow ? row.key : row.label}
            </text>
            {row.runs.map((vals, run) => (
              <g key={run}>
                <path
                  d={vals.map((v, i) => `M${x(v).toFixed(1)},${(yOf(r, run) + (((i * 37) % 9) - 4)).toFixed(1)}h0`).join("")}
                  stroke="var(--viz-1)"
                  strokeOpacity={0.45}
                  strokeWidth={5}
                  strokeLinecap="round"
                />
              </g>
            ))}
            <line x1={x(pct(row.runs.flat(), 0.5))} x2={x(pct(row.runs.flat(), 0.5))} y1={m.top + r * rowH - 2} y2={m.top + r * rowH + band * 3 + 2} stroke="var(--ink)" strokeWidth={2} />
          </g>
        ))}
        {hover ? <circle cx={x(h!.v)} cy={yOf(hover.r, hover.run)} r={5} fill="var(--viz-1)" stroke="var(--paper)" strokeWidth={2} /> : null}
      </svg>
      {hover && h ? (
        <Tooltip x={x(h.v)} y={yOf(hover.r, hover.run) - 8} width={width}>
          <div className="font-mono text-[0.95rem] font-semibold">{h.v.toFixed(1)} ms</div>
          <div className="text-muted">
            {h.row.label} · run {hover.run + 1} · request {hover.i + 1}
          </div>
        </Tooltip>
      ) : null}
      <p className="mt-1 text-[0.72rem] text-muted">Each dot is one request; each condition has three bands, one per fresh server. The black tick is the median.</p>
      <TableView
        caption={title}
        columns={["Condition", "Run", "p50 (ms)", "p95 (ms)", "max (ms)"]}
        rows={rows.flatMap((row) => row.runs.map((v, run) => [row.label, run + 1, pct(v, 0.5).toFixed(1), pct(v, 0.95).toFixed(1), Math.max(...v).toFixed(1)]))}
      />
    </div>
  );
}
