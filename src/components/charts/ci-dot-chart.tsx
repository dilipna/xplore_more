"use client";

import { useState } from "react";
import { AXIS_TEXT, LABEL_TEXT, TableView, Tooltip, linearScale, niceTicks, useMeasuredWidth } from "./kit";

export type CiRow = { key: string; label: string; mean: number; lo: number; hi: number; highlight?: boolean; note?: string };

/**
 * Dot-and-whisker: one point estimate per system with its 95% bootstrap interval.
 * One series, so no legend; the shipped system is emphasised and the rest are grey.
 */
export function CiDotChart({
  rows,
  title,
  metric,
  domain,
  digits = 3,
}: {
  rows: CiRow[];
  title: string;
  metric: string;
  domain: [number, number];
  digits?: number;
}) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const narrow = width < 520;
  const labelW = narrow ? 128 : 220;
  const valueW = 52;
  const rowH = narrow ? 40 : 34;
  const top = 6;
  const axisH = 26;
  const plotH = rows.length * rowH;
  const x = linearScale(domain, [labelW, width - valueW]);
  const ticks = niceTicks(domain[0], domain[1], narrow ? 3 : 4);
  const height = top + plotH + axisH;
  const fmt = (v: number) => v.toFixed(digits);
  const activeRow = active === null ? null : rows[active];

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="group" aria-label={title} className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t} aria-hidden>
            <line x1={x(t)} x2={x(t)} y1={top} y2={top + plotH} stroke="var(--line)" strokeWidth={1} />
            <text x={x(t)} y={height - 8} textAnchor="middle" className={AXIS_TEXT}>
              {t.toFixed(1)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cy = top + i * rowH + rowH / 2;
          const color = r.highlight ? "var(--viz-1)" : "var(--viz-muted)";
          const words = narrow ? r.label.split(" (")[0]! : r.label;
          return (
            <g
              key={r.key}
              role="img"
              tabIndex={0}
              aria-label={`${r.label}: ${metric} ${fmt(r.mean)}, 95% interval ${fmt(r.lo)} to ${fmt(r.hi)}`}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="outline-none"
            >
              <rect
                x={0}
                y={cy - rowH / 2}
                width={width}
                height={rowH}
                rx={4}
                fill={active === i ? "var(--accent-soft)" : "transparent"}
                opacity={active === i ? 0.6 : 1}
              />
              <text
                x={labelW - 14}
                y={cy}
                dy="0.35em"
                textAnchor="end"
                className={`${LABEL_TEXT} ${r.highlight ? "font-semibold" : ""}`}
              >
                {words}
              </text>
              <line x1={x(r.lo)} x2={x(r.hi)} y1={cy} y2={cy} stroke={color} strokeWidth={2} strokeLinecap="round" />
              <circle cx={x(r.mean)} cy={cy} r={5} fill={color} stroke="var(--paper)" strokeWidth={2} />
              <text x={width - valueW + 10} y={cy} dy="0.35em" className="fill-ink font-mono text-[12px]">
                {fmt(r.mean)}
              </text>
            </g>
          );
        })}
      </svg>
      {activeRow ? (
        <Tooltip x={x(activeRow.mean)} y={top + (active ?? 0) * rowH - 2} width={width}>
          <div className="font-mono text-[0.95rem] font-semibold">{fmt(activeRow.mean)}</div>
          <div className="text-muted">
            95% interval {fmt(activeRow.lo)} – {fmt(activeRow.hi)}
          </div>
          <div className="mt-0.5">{activeRow.label}</div>
          {activeRow.note ? <div className="mt-0.5 text-muted">{activeRow.note}</div> : null}
        </Tooltip>
      ) : null}
      <TableView
        caption={title}
        columns={["System", metric, "95% interval"]}
        rows={rows.map((r) => [r.label, fmt(r.mean), `${fmt(r.lo)} – ${fmt(r.hi)}`])}
      />
    </div>
  );
}
