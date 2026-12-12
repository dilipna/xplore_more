"use client";

import { useId, useState, type PointerEvent } from "react";
import type { LagRow } from "@/lib/lag-model";
import { AXIS_TEXT, KeyLine, TableView, Tooltip, logScale, useMeasuredWidth } from "./kit";

const SCRAPES = [
  { key: "5", label: "5 s", note: "the cadence the PR's table assumed" },
  { key: "1", label: "1 s", note: "the scrape loop's default" },
  { key: "0.05", label: "50 ms", note: "what the shipped manifests set" },
] as const;

function duration(s: number): string {
  const n = Number.isInteger(s) ? s.toLocaleString("en-US") : s.toFixed(2);
  if (s < 120) return `${n} s`;
  const m = Math.round(s / 60);
  if (m < 120) return `${n} s, about ${m} min`;
  return `${n} s, about ${Math.floor(m / 60)} h ${m % 60} min`;
}

const fmtN = (n: number) => n.toLocaleString("en-US");
const fmtTickN = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1000}K`);

/**
 * The router-lag simulator. The curves are computed at build time by the TypeScript port of
 * lag_model.py (tested against the Python output), so this component only draws them.
 */
export function LagSimulator({ ns, curves, initial = 6 }: { ns: number[]; curves: Record<string, LagRow[]>; initial?: number }) {
  const id = useId();
  const [idx, setIdx] = useState(initial);
  const [scrape, setScrape] = useState<string>("5");
  const [hover, setHover] = useState<number | null>(null);
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const rows = curves[scrape] ?? [];
  const row = rows[idx];

  const narrow = width < 560;
  const m = { top: 16, right: narrow ? 12 : 118, bottom: 36, left: 52 };
  const height = 280;
  const x = logScale([ns[0]!, ns.at(-1)!], [m.left, width - m.right]);
  const y = logScale([3, 10_000], [height - m.bottom, m.top]);
  const path = (key: "lifetime" | "recent") =>
    rows
      .filter((r) => r[key] !== null)
      .map((r, i) => `${i ? "L" : "M"}${x(r.n).toFixed(1)},${y(r[key]!).toFixed(1)}`)
      .join("");

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    let best = 0;
    ns.forEach((n, i) => {
      if (Math.abs(x(n) - px) < Math.abs(x(ns[best]!) - px)) best = i;
    });
    setHover(best);
  };

  const shown = hover ?? idx;
  const shownRow = rows[shown];
  const last = rows.at(-1);

  return (
    <div className="font-sans">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-n`} className="block text-[0.8rem] font-medium text-muted">
            Requests the pod served before it slowed down
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              id={`${id}-n`}
              type="range"
              min={0}
              max={ns.length - 1}
              step={1}
              value={idx}
              onChange={(e) => setIdx(Number(e.target.value))}
              aria-valuetext={`${fmtN(ns[idx]!)} requests`}
              className="w-full accent-[var(--accent)]"
            />
            <output htmlFor={`${id}-n`} className="w-24 shrink-0 text-right font-mono text-sm text-ink tnum">
              {fmtN(ns[idx]!)}
            </output>
          </div>
        </div>
        <fieldset className="shrink-0">
          <legend className="text-[0.8rem] font-medium text-muted">Gateway scrape interval</legend>
          <div className="mt-1 inline-flex rounded-md border border-line p-0.5">
            {SCRAPES.map((s) => (
              <label
                key={s.key}
                title={s.note}
                className={`cursor-pointer rounded px-2.5 py-1 text-[0.8rem] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                  scrape === s.key ? "bg-accent-soft font-medium text-ink" : "text-muted hover:text-ink"
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-scrape`}
                  value={s.key}
                  checked={scrape === s.key}
                  onChange={() => setScrape(s.key)}
                  className="sr-only"
                />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div aria-live="polite" className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-line bg-surface px-4 py-3">
          <p className="flex items-center text-[0.75rem] text-muted">
            <KeyLine color="var(--viz-2)" />
            Lifetime mean (before the fix)
          </p>
          <p className="mt-1 text-[1.6rem] font-semibold leading-tight text-ink">
            {row?.lifetime != null ? `${row.lifetime.toLocaleString("en-US")} s` : "n/a"}
          </p>
          <p className="text-[0.75rem] text-muted">{row?.lifetime != null ? duration(row.lifetime).split(", ")[1] ?? " " : ""}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface px-4 py-3">
          <p className="flex items-center text-[0.75rem] text-muted">
            <KeyLine color="var(--viz-1)" />
            Last-minute window (the fix)
          </p>
          <p className="mt-1 text-[1.6rem] font-semibold leading-tight text-ink">
            {row?.recent != null ? `${row.recent.toLocaleString("en-US")} s` : "n/a"}
          </p>
          <p className="text-[0.75rem] text-muted">{" "}</p>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        With {fmtN(ns[idx]!)} requests before the slowdown, the lifetime mean takes{" "}
        {row?.lifetime != null ? duration(row.lifetime) : "no time"} to react; the last-minute window takes{" "}
        {row?.recent != null ? duration(row.recent) : "no time"}.
      </p>

      <div ref={ref} className="relative mt-5">
        {narrow ? (
          <div className="mb-1 flex gap-4 text-[0.75rem] text-muted" aria-hidden>
            <span>
              <KeyLine color="var(--viz-2)" />
              lifetime mean
            </span>
            <span>
              <KeyLine color="var(--viz-1)" />
              last-minute window
            </span>
          </div>
        ) : null}
        <svg
          width={width}
          height={height}
          role="img"
          aria-label="Seconds until the router stops preferring the slowed pod, against requests served before the slowdown, both on log scales. The lifetime mean grows in proportion to the request count; the last-minute window stays flat."
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          className="block touch-pan-y"
        >
          {[10, 100, 1000, 10_000].map((t) => (
            <g key={t} aria-hidden>
              <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={m.left - 8} y={y(t)} dy="0.35em" textAnchor="end" className={AXIS_TEXT}>
                {t.toLocaleString("en-US")} s
              </text>
            </g>
          ))}
          {[1_000, 10_000, 100_000, 1_000_000].map((t) => (
            <text key={t} x={x(t)} y={height - m.bottom + 18} textAnchor="middle" className={AXIS_TEXT} aria-hidden>
              {fmtTickN(t)}
            </text>
          ))}
          <text x={(m.left + width - m.right) / 2} y={height - 4} textAnchor="middle" className={AXIS_TEXT} aria-hidden>
            requests served before the slowdown
          </text>
          {hover !== null ? (
            <line x1={x(ns[hover]!)} x2={x(ns[hover]!)} y1={m.top} y2={height - m.bottom} stroke="var(--line-strong)" aria-hidden />
          ) : null}
          <path d={path("lifetime")} fill="none" stroke="var(--viz-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={path("recent")} fill="none" stroke="var(--viz-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {shownRow?.lifetime != null ? (
            <circle cx={x(shownRow.n)} cy={y(shownRow.lifetime)} r={5} fill="var(--viz-2)" stroke="var(--paper)" strokeWidth={2} />
          ) : null}
          {shownRow?.recent != null ? (
            <circle cx={x(shownRow.n)} cy={y(shownRow.recent)} r={5} fill="var(--viz-1)" stroke="var(--paper)" strokeWidth={2} />
          ) : null}
          {!narrow && last?.lifetime != null && last.recent != null ? (
            <g aria-hidden>
              <text x={width - m.right + 10} y={y(last.lifetime)} dy="0.35em" className="fill-ink font-sans text-[12px]">
                lifetime mean
              </text>
              <text x={width - m.right + 10} y={y(last.recent)} dy="0.35em" className="fill-ink font-sans text-[12px]">
                last-minute window
              </text>
            </g>
          ) : null}
        </svg>
        {hover !== null && shownRow ? (
          <Tooltip x={x(shownRow.n)} y={m.top + 4} width={width}>
            <div className="text-muted">{fmtN(shownRow.n)} requests before</div>
            <div className="mt-1 flex items-center justify-between">
              <span>
                <KeyLine color="var(--viz-2)" />
                lifetime
              </span>
              <span className="font-mono font-semibold">{shownRow.lifetime?.toLocaleString("en-US")} s</span>
            </div>
            <div className="flex items-center justify-between">
              <span>
                <KeyLine color="var(--viz-1)" />
                last minute
              </span>
              <span className="font-mono font-semibold">{shownRow.recent?.toLocaleString("en-US")} s</span>
            </div>
          </Tooltip>
        ) : null}
        <TableView
          caption="Seconds until the router reacts, by requests served before the slowdown"
          columns={["Requests before", "Lifetime mean (s)", "Last-minute window (s)"]}
          rows={rows.map((r) => [fmtN(r.n), r.lifetime?.toLocaleString("en-US") ?? "n/a", r.recent?.toLocaleString("en-US") ?? "n/a"])}
        />
      </div>
    </div>
  );
}
