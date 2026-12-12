"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { AXIS_TEXT, KeyLine, TableView, Tooltip, linearScale, useMeasuredWidth } from "./kit";

type Point = { t: number; lifetime: number; recent: number | null };

/**
 * The slowed pod's routing score over time under both rules, against the other pod's 0.5 s.
 * Two series, named at their right ends (well apart), plus a legend row on narrow screens.
 */
export function ScoreTimeline({ points, threshold = 0.5, title }: { points: Point[]; threshold?: number; title: string }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const narrow = width < 560;
  const m = { top: 14, right: narrow ? 12 : 120, bottom: 34, left: 44 };
  const height = 260;
  const t0 = points[0]!.t;
  const t1 = points.at(-1)!.t;
  const x = linearScale([t0, t1], [m.left, width - m.right]);
  const y = linearScale([0, 2.2], [height - m.bottom, m.top]);
  const line = (key: "lifetime" | "recent") =>
    points
      .filter((p) => p[key] !== null)
      .map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p[key]!).toFixed(1)}`)
      .join("");
  const firstOver = (key: "lifetime" | "recent") => points.find((p) => p.t > 0 && (p[key] ?? 0) > threshold);
  const recentCross = firstOver("recent");
  const lifetimeCross = firstOver("lifetime");
  const last = points.at(-1)!;

  const nearest = (px: number) => {
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.t) - px) < Math.abs(x(points[best]!.t) - px)) best = i;
    });
    return best;
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => setActive(nearest(e.clientX - e.currentTarget.getBoundingClientRect().left));
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setActive((c) => Math.min(points.length - 1, Math.max(0, (c ?? 0) + (e.key === "ArrowRight" ? 1 : -1))));
  };
  const a = active === null ? null : points[active]!;

  return (
    <div ref={ref} className="relative font-sans">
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
        tabIndex={0}
        aria-label={`${title}. The last-minute window crosses the other pod's ${threshold} s at ${recentCross?.t ?? "?"} s; the lifetime mean at ${lifetimeCross?.t ?? "?"} s. Use the arrow keys to read each scrape.`}
        onPointerMove={onMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        className="block touch-pan-y rounded-md outline-offset-4"
      >
        {[0, 0.5, 1, 1.5, 2].map((v) => (
          <g key={v} aria-hidden>
            <line x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} stroke={v === threshold ? "var(--ink)" : "var(--line)"} strokeWidth={1} />
            <text x={m.left - 8} y={y(v)} dy="0.35em" textAnchor="end" className={AXIS_TEXT}>
              {v} s
            </text>
          </g>
        ))}
        <text x={x(t1) - 4} y={y(threshold) - 6} textAnchor="end" className={AXIS_TEXT} aria-hidden>
          other pod scores {threshold} s
        </text>
        <line x1={x(0)} x2={x(0)} y1={m.top} y2={height - m.bottom} stroke="var(--line-strong)" aria-hidden />
        <text x={x(0) + 6} y={m.top + 10} className={AXIS_TEXT} aria-hidden>
          pod slows down
        </text>
        {[0, 100, 200, 300, 400, 500, 600, 700].filter((t) => t >= t0 && t <= t1).map((t) => (
          <text key={t} x={x(t)} y={height - m.bottom + 18} textAnchor="middle" className={AXIS_TEXT} aria-hidden>
            {t}
          </text>
        ))}
        <text x={(m.left + width - m.right) / 2} y={height - 2} textAnchor="middle" className={AXIS_TEXT} aria-hidden>
          seconds after the slowdown
        </text>
        {a ? <line x1={x(a.t)} x2={x(a.t)} y1={m.top} y2={height - m.bottom} stroke="var(--line-strong)" aria-hidden /> : null}
        <path d={line("lifetime")} fill="none" stroke="var(--viz-2)" strokeWidth={2} strokeLinejoin="round" />
        <path d={line("recent")} fill="none" stroke="var(--viz-1)" strokeWidth={2} strokeLinejoin="round" />
        {recentCross ? (
          <g aria-hidden>
            <circle cx={x(recentCross.t)} cy={y(recentCross.recent!)} r={5} fill="var(--viz-1)" stroke="var(--paper)" strokeWidth={2} />
            <text x={x(recentCross.t) + 9} y={y(recentCross.recent!) + 16} className="fill-ink font-mono text-[12px] font-semibold">
              {recentCross.t} s
            </text>
          </g>
        ) : null}
        {lifetimeCross ? (
          <g aria-hidden>
            <circle cx={x(lifetimeCross.t)} cy={y(lifetimeCross.lifetime)} r={5} fill="var(--viz-2)" stroke="var(--paper)" strokeWidth={2} />
            <text x={x(lifetimeCross.t)} y={y(lifetimeCross.lifetime) - 12} textAnchor="middle" className="fill-ink font-mono text-[12px] font-semibold">
              {lifetimeCross.t} s
            </text>
          </g>
        ) : null}
        {!narrow ? (
          <g aria-hidden>
            <text x={width - m.right + 10} y={y(last.lifetime)} dy="0.35em" className="fill-ink text-[12px]">
              lifetime mean
            </text>
            {last.recent !== null ? (
              <text x={width - m.right + 10} y={y(last.recent)} dy="0.35em" className="fill-ink text-[12px]">
                last-minute window
              </text>
            ) : null}
          </g>
        ) : null}
        {a ? (
          <g aria-hidden>
            <circle cx={x(a.t)} cy={y(a.lifetime)} r={4} fill="var(--viz-2)" stroke="var(--paper)" strokeWidth={2} />
            {a.recent !== null ? <circle cx={x(a.t)} cy={y(a.recent)} r={4} fill="var(--viz-1)" stroke="var(--paper)" strokeWidth={2} /> : null}
          </g>
        ) : null}
      </svg>
      {a ? (
        <Tooltip x={x(a.t)} y={m.top + 4} width={width}>
          <div className="text-muted">{a.t} s after the slowdown</div>
          <div className="mt-1 flex justify-between">
            <span>
              <KeyLine color="var(--viz-2)" />
              lifetime
            </span>
            <span className="font-mono font-semibold">{a.lifetime.toFixed(3)} s</span>
          </div>
          <div className="flex justify-between">
            <span>
              <KeyLine color="var(--viz-1)" />
              last minute
            </span>
            <span className="font-mono font-semibold">{a.recent === null ? "n/a" : `${a.recent.toFixed(3)} s`}</span>
          </div>
        </Tooltip>
      ) : null}
      <TableView
        caption={title}
        columns={["Seconds after slowdown", "Lifetime mean (s)", "Last-minute window (s)"]}
        rows={points.map((p) => [p.t, p.lifetime.toFixed(4), p.recent === null ? "n/a" : p.recent.toFixed(4)])}
      />
    </div>
  );
}
