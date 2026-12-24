"use client";

import { useState } from "react";
import { blocksOf, reuse, type Segment } from "@/lib/prefix-blocks";

type Layout = "A" | "C" | "D";
const SHARED: Segment = { kind: "shared", tokens: 1508, label: "runbook" };
const META: Segment = { kind: "unique", tokens: 67, label: "request ID and timestamp" };
const QUESTION: Segment = { kind: "unique", tokens: 25, label: "question" };
const LAYOUTS: Record<Layout, { title: string; segments: Segment[] }> = {
  A: { title: "No metadata", segments: [SHARED, QUESTION] },
  C: { title: "Metadata first", segments: [META, SHARED, QUESTION] },
  D: { title: "Metadata last", segments: [SHARED, META, QUESTION] },
};

export function PrefixCacheLab({ measured }: { measured: Record<Layout, { p50: number; cache_rate: number }> }) {
  const [layout, setLayout] = useState<Layout>("C");
  const { segments } = LAYOUTS[layout];
  const blocks = blocksOf(segments);
  const r = reuse(segments);
  const m = measured[layout];

  return (
    <div className="rounded-xl border border-line bg-surface p-4 font-sans sm:p-5">
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted">Try it: where the metadata goes</p>
      <div role="radiogroup" aria-label="Prompt layout" className="mt-3 inline-flex flex-wrap gap-1 rounded-md border border-line p-0.5">
        {(Object.keys(LAYOUTS) as Layout[]).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={layout === k}
            onClick={() => setLayout(k)}
            className={`rounded px-3 py-1 text-[0.8rem] ${layout === k ? "bg-accent-soft font-medium text-ink" : "text-muted hover:text-ink"}`}
          >
            {LAYOUTS[k].title}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[0.8rem] text-muted">
        The second request&apos;s prompt, in blocks of 16 tokens:{" "}
        {segments.map((s, i) => (
          <span key={s.label}>
            {i ? " + " : ""}
            {s.label} <span className="font-mono text-ink">{s.tokens}</span>
          </span>
        ))}
      </p>
      <div className="mt-3 flex flex-wrap gap-[3px]" role="img" aria-label={`${blocks.filter((b) => b.hit).length} of ${blocks.length} blocks reused`}>
        {blocks.map((b) => {
          const unique = b.parts.some((p) => segments[p.segment]!.kind === "unique");
          return (
            <span
              key={b.index}
              title={`Block ${b.index + 1}: tokens ${b.start + 1}-${b.end}${b.hit ? ", reused" : ", computed again"}`}
              className={`relative size-3.5 rounded-[3px] ${b.hit ? "bg-viz-1" : "border border-line-strong bg-paper"}`}
            >
              {unique ? <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-b-[2px] bg-viz-2" /> : null}
            </span>
          );
        })}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.72rem] text-muted">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-sm bg-viz-1" /> reused from the cache
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-sm border border-line-strong bg-paper" /> computed again
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-[3px] w-2.5 bg-viz-2" /> holds per-request text
        </li>
      </ul>
      <div className="mt-4 grid grid-cols-3 gap-2" aria-live="polite">
        {[
          ["tokens reused", `${r.hit.toLocaleString("en-US")} of ${r.total.toLocaleString("en-US")}`],
          ["predicted / measured reuse", `${(100 * r.rate).toFixed(1)}% / ${(100 * m.cache_rate).toFixed(1)}%`],
          ["measured TTFT p50", `${m.p50.toFixed(0)} ms`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg border border-line bg-paper px-2 py-2.5">
            <p className="text-[1.05rem] font-semibold leading-tight text-ink sm:text-[1.2rem]">{v}</p>
            <p className="text-[0.7rem] leading-tight text-muted">{l}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[0.72rem] leading-snug text-muted">
        The runbook is 1,500 tokens; the 1,508 here includes the chat template, my estimate from the measured token counts.
        Measured values are medians of three runs on a 4 GB laptop GPU.
      </p>
    </div>
  );
}
