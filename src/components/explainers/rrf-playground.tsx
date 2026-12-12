"use client";

import { useId, useMemo, useState } from "react";
import { DEFAULT_K, fuse } from "@/lib/rrf";

type Doc = { id: string; title: string };

// Toy data: invented headlines for one query, to show the mechanics. Not from the eval set.
const DOCS: Doc[] = [
  { id: "a", title: "Commerce tightens chip export rules" },
  { id: "b", title: "Export rules: what changes for GPU makers" },
  { id: "c", title: "Chipmakers lobby on export licensing" },
  { id: "d", title: "New export rules hit cloud providers" },
  { id: "e", title: "Analysts weigh the export-rule impact" },
  { id: "f", title: "GPU stocks slide on new trade limits" },
  { id: "g", title: "Datacenter build-outs slow in Asia" },
];
const TITLE = new Map(DOCS.map((d) => [d.id, d.title]));
const INITIAL: [string[], string[]] = [
  ["a", "b", "c", "d", "e"],
  ["f", "a", "d", "g", "b"],
];
const LISTS = [
  { name: "Full-text (lexical)", short: "lexical", color: "var(--viz-1)" },
  { name: "Embeddings (dense)", short: "dense", color: "var(--viz-2)" },
];

function move(list: string[], i: number, by: -1 | 1): string[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

export function RrfPlayground() {
  const id = useId();
  const [lists, setLists] = useState<[string[], string[]]>(INITIAL);
  const [k, setK] = useState(DEFAULT_K);
  const fused = useMemo(() => fuse(lists, k), [lists, k]);
  const maxScore = 2 / (k + 1);
  const ratio = (k + 2) / (k + 1);

  const reorder = (which: 0 | 1, i: number, by: -1 | 1) =>
    setLists((cur) => (which === 0 ? [move(cur[0], i, by), cur[1]] : [cur[0], move(cur[1], i, by)]));

  return (
    <div className="rounded-xl border border-line bg-surface p-4 font-sans sm:p-5">
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted">
        Try it: reciprocal rank fusion
      </p>
      <p className="mt-1 text-[0.85rem] text-muted">
        Toy data. Two retrievers ranked five headlines each for one query. Reorder either list, or change k.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {LISTS.map((l, which) => (
          <div key={l.name} className="min-w-0">
            <h4 className="mb-2 flex items-center gap-2 text-[0.8rem] font-semibold text-ink">
              <span aria-hidden className="inline-block size-2.5 rounded-sm" style={{ background: l.color }} />
              {l.name}
            </h4>
            <ol className="space-y-1">
              {lists[which as 0 | 1].map((docId, i, arr) => (
                <li key={docId} className="flex items-center gap-2 rounded-md border border-line bg-paper px-2 py-1.5 text-[0.82rem]">
                  <span className="w-4 shrink-0 text-right font-mono text-[0.75rem] text-muted tnum">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-ink" title={TITLE.get(docId)}>
                    {TITLE.get(docId)}
                  </span>
                  <span className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      onClick={() => reorder(which as 0 | 1, i, -1)}
                      disabled={i === 0}
                      aria-label={`Move "${TITLE.get(docId)}" up in the ${l.short} list`}
                      className="inline-flex size-7 items-center justify-center rounded text-muted hover:bg-accent-soft hover:text-ink disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => reorder(which as 0 | 1, i, 1)}
                      disabled={i === arr.length - 1}
                      aria-label={`Move "${TITLE.get(docId)}" down in the ${l.short} list`}
                      className="inline-flex size-7 items-center justify-center rounded text-muted hover:bg-accent-soft hover:text-ink disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label htmlFor={`${id}-k`} className="text-[0.8rem] font-medium text-ink">
          k = <span className="font-mono tnum">{k}</span>
        </label>
        <input
          id={`${id}-k`}
          type="range"
          min={1}
          max={200}
          value={k}
          onChange={(e) => setK(Number(e.target.value))}
          className="min-w-40 flex-1 accent-[var(--accent)]"
        />
        <div className="flex gap-1">
          {[1, 10, 60].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setK(v)}
              aria-pressed={k === v}
              className={`rounded border px-2 py-0.5 font-mono text-[0.75rem] ${
                k === v ? "border-accent bg-accent-soft text-ink" : "border-line text-muted hover:text-ink"
              }`}
            >
              {v}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setLists(INITIAL);
              setK(DEFAULT_K);
            }}
            className="rounded border border-line px-2 py-0.5 text-[0.75rem] text-muted hover:text-ink"
          >
            Reset
          </button>
        </div>
      </div>
      <p className="mt-1 text-[0.78rem] text-muted" aria-live="polite">
        At k = {k}, a first place is worth {ratio.toFixed(ratio < 1.1 ? 3 : 2)}× a second place, so{" "}
        {k <= 5 ? "the top rank in either list dominates." : "showing up in both lists matters more than being first in one."}
      </p>

      <h4 className="mt-5 text-[0.8rem] font-semibold text-ink">Fused order</h4>
      <div className="mt-1 flex gap-4 text-[0.72rem] text-muted" aria-hidden>
        {LISTS.map((l) => (
          <span key={l.short} className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 rounded-full" style={{ background: l.color }} />
            from the {l.short} list
          </span>
        ))}
      </div>
      <ol className="mt-2 space-y-2">
        {fused.map((f, i) => (
          <li key={f.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-[0.82rem]">
            <span className="text-right font-mono text-[0.75rem] text-muted tnum">{i + 1}</span>
            <span className="min-w-0 truncate text-ink">{TITLE.get(f.id)}</span>
            <span className="font-mono text-[0.75rem] text-ink tnum">{f.score.toFixed(4)}</span>
            <span />
            <span
              className="col-span-2 flex h-2 gap-[2px]"
              role="img"
              aria-label={f.contributions
                .map((c) => `rank ${c.rank} in the ${LISTS[c.list]!.short} list adds ${c.score.toFixed(4)}`)
                .join("; ")}
            >
              {f.contributions.map((c) => (
                <span
                  key={c.list}
                  className="h-2 rounded-full"
                  style={{ width: `${(c.score / maxScore) * 100}%`, background: LISTS[c.list]!.color }}
                />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
