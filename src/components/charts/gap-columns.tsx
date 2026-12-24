"use client";

import { useState, type KeyboardEvent } from "react";
import { AXIS_TEXT, TableView, Tooltip, linearScale, niceAxis, useMeasuredWidth } from "./kit";

/** Rounded data-end, square at the baseline. */
function columnPath(x: number, y: number, w: number, base: number): string {
  const r = Math.min(4, w / 2, Math.max(0, base - y));
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
}

/**
 * Inter-token gaps of one streamed response, one column per gap. One series; the stall is
 * emphasised and carries the only direct label. Arrow keys walk the columns.
 */
export function GapColumns({
  gaps,
  highlight,
  median,
  title,
}: {
  gaps: number[];
  highlight: number;
  median: number;
  title: string;
}) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const m = { top: 30, right: 8, bottom: 30, left: 44 };
  const height = 240;
  const max = Math.max(...gaps);
  const yTicks = niceAxis(max, 4);
  const yMax = yTicks.at(-1) ?? max;
  const y = linearScale([0, yMax], [height - m.bottom, m.top]);
  const plotW = width - m.left - m.right;
  const band = plotW / gaps.length;
  const barW = Math.min(24, Math.max(1.5, band - 2));
  const xAt = (i: number) => m.left + i * band + (band - barW) / 2;
  const base = height - m.bottom;

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    setActive((cur) => {
      const c = cur ?? highlight;
      if (e.key === "Home") return 0;
      if (e.key === "End") return gaps.length - 1;
      return Math.min(gaps.length - 1, Math.max(0, c + (e.key === "ArrowRight" ? 1 : -1)));
    });
  };

  const a = active === null ? null : { i: active, v: gaps[active]! };

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${title}. ${gaps.length} gaps; the largest is ${max.toFixed(1)} ms at gap ${highlight + 1}; the median is ${median.toFixed(1)} ms. Use the arrow keys to read each gap.`}
        tabIndex={0}
        onKeyDown={onKey}
        onFocus={() => setActive((c) => c ?? highlight)}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
        className="block rounded-md outline-offset-4"
      >
        {yTicks.map((t) => (
          <g key={t} aria-hidden>
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={m.left - 8} y={y(t)} dy="0.35em" textAnchor="end" className={AXIS_TEXT}>
              {t}
            </text>
          </g>
        ))}
        <text x={m.left - 8} y={m.top - 16} textAnchor="end" className={AXIS_TEXT} aria-hidden>
          ms
        </text>
        {gaps.map((g, i) => (
          <g key={i} onPointerEnter={() => setActive(i)}>
            <rect x={m.left + i * band} y={m.top} width={band} height={base - m.top} fill="transparent" />
            <path
              d={columnPath(xAt(i), y(g), barW, base)}
              fill={i === highlight ? "var(--viz-2)" : "var(--viz-muted)"}
              opacity={active === null || active === i ? 1 : 0.55}
            />
          </g>
        ))}
        <line x1={m.left} x2={width - m.right} y1={y(median)} y2={y(median)} stroke="var(--ink)" strokeWidth={1} aria-hidden />
        <text x={width - m.right} y={y(median) - 6} textAnchor="end" className={AXIS_TEXT} aria-hidden>
          median {median.toFixed(1)} ms
        </text>
        <text
          x={Math.min(xAt(highlight) + barW + 6, width - 90)}
          y={y(gaps[highlight]!) + 12}
          className="fill-ink font-mono text-[12px] font-semibold"
          aria-hidden
        >
          {gaps[highlight]!.toFixed(0)} ms stall
        </text>
        <line x1={m.left} x2={width - m.right} y1={base} y2={base} stroke="var(--line-strong)" aria-hidden />
        {[0, 9, 19, 29, 39, 49, 59].filter((i) => i < gaps.length).map((i) => (
          <text key={i} x={xAt(i) + barW / 2} y={height - 10} textAnchor="middle" className={AXIS_TEXT} aria-hidden>
            {i + 1}
          </text>
        ))}
      </svg>
      {a ? (
        <Tooltip x={xAt(a.i) + barW / 2} y={y(a.v) - 8} width={width}>
          <div className="font-mono text-[0.95rem] font-semibold">{a.v.toFixed(1)} ms</div>
          <div className="text-muted">
            gap {a.i + 1} of {gaps.length}
            {a.i === highlight ? " · the stall" : ""}
          </div>
        </Tooltip>
      ) : null}
      <TableView
        caption={title}
        columns={["Gap", "Milliseconds"]}
        rows={gaps.map((g, i) => [i + 1, `${g.toFixed(3)}${i === highlight ? " (stall)" : ""}`])}
      />
    </div>
  );
}
