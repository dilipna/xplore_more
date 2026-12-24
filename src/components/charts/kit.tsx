"use client";

// A small chart kit: scales, ticks, a measured width, a tooltip and a table view.
// Marks follow the dataviz spec: 2px lines, >=8px dots with a 2px surface ring,
// hairline solid grid, text in text tokens (never the series color).

import { useEffect, useRef, useState, type ReactNode } from "react";

export function useMeasuredWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export type Scale = (v: number) => number;

export function linearScale([d0, d1]: [number, number], [r0, r1]: [number, number]): Scale {
  return (v) => r0 + ((v - d0) * (r1 - r0)) / (d1 - d0);
}

export function logScale([d0, d1]: [number, number], [r0, r1]: [number, number]): Scale {
  const l0 = Math.log10(d0);
  const l1 = Math.log10(d1);
  return (v) => r0 + ((Math.log10(v) - l0) * (r1 - r0)) / (l1 - l0);
}

/** Round, evenly spaced ticks covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  const raw = span / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

export function fmtTick(v: number): string {
  if (Math.abs(v) >= 10_000) return `${v / 1000}K`;
  return v.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

/** Tooltip anchored inside a relative container. Values lead, labels follow. */
export function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const w = 200;
  const left = Math.min(Math.max(x - w / 2, 4), Math.max(4, width - w - 4));
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute z-10 rounded-md border border-line bg-surface px-3 py-2 font-sans text-[0.78rem] leading-snug text-ink shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
      style={{ left, top: Math.max(0, y), width: w, transform: "translateY(-100%)" }}
    >
      {children}
    </div>
  );
}

export function KeyLine({ color }: { color: string }) {
  return <span aria-hidden className="mr-1.5 inline-block h-[2px] w-3 align-middle" style={{ background: color }} />;
}

/** Every chart has a table twin: the accessible, copyable equivalent. */
export function TableView({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: Array<Array<ReactNode>>;
}) {
  return (
    <details className="mt-3 font-sans text-[0.82rem] text-muted" data-no-print>
      <summary className="cursor-pointer select-none hover:text-ink">Show the numbers</summary>
      <div className="mt-2 max-h-80 overflow-auto rounded-md border border-line" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full border-collapse text-left tnum">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-surface">
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className="border-b border-line px-3 py-1.5 font-semibold text-muted">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line last:border-0">
                {r.map((cell, j) => (
                  <td key={j} className="px-3 py-1 text-ink">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export const AXIS_TEXT = "fill-muted font-sans text-[11px]";
export const LABEL_TEXT = "fill-ink font-sans text-[12px]";

/** Round ticks from 0 that always reach past `max`, so no mark ever leaves the plot. */
export function niceAxis(max: number, count = 4): number[] {
  const t = niceTicks(0, max, count);
  if (t.length > 1 && t.at(-1)! < max) t.push(Number((t.at(-1)! + (t[1]! - t[0]!)).toFixed(10)));
  return t;
}
