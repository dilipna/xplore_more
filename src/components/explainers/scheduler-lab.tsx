"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { simulate, type Frame, type Policy, type SimEvent } from "@/lib/spec-sched";

const POLICIES: Array<{ policy: Policy; title: string; sub: string }> = [
  { policy: "evict", title: "vLLM today", sub: "evict a request to fit the drafts" },
  { policy: "drop-drafts", title: "With my fix", sub: "drop this step's drafts first" },
];

const name = (id: number) => `R${id + 1}`;

function describe(events: SimEvent[]): string {
  const evict = events.find((e) => e.kind === "evict") as Extract<SimEvent, { kind: "evict" }> | undefined;
  if (evict) return `${name(evict.by)} wanted a block for its drafts, so ${name(evict.id)} was evicted and its ${evict.lost} computed tokens thrown away.`;
  const drop = events.find((e) => e.kind === "drop");
  if (drop) return `${name(drop.id)} skipped its drafts this step. Nobody was evicted.`;
  const admit = events.find((e) => e.kind === "admit" && e.recompute > 0) as Extract<SimEvent, { kind: "admit" }> | undefined;
  if (admit) return `${name(admit.id)} came back and recomputed ${admit.recompute} tokens it had already processed once.`;
  const fin = events.find((e) => e.kind === "finish");
  if (fin) return `${name(fin.id)} finished and freed its blocks.`;
  return "Every running request decoded a token plus its accepted drafts.";
}

function Panel({ frame, title, sub, requests, pool, totalSteps }: { frame: Frame | undefined; title: string; sub: string; requests: number; pool: number; totalSteps: number }) {
  const used = frame?.held.reduce((n, h) => n + h.blocks, 0) ?? 0;
  const evicted = new Set((frame?.events ?? []).filter((e) => e.kind === "evict").map((e) => e.id));
  const dropped = new Set((frame?.events ?? []).filter((e) => e.kind === "drop").map((e) => e.id));
  const held = new Map(frame?.held.map((h) => [h.id, h.blocks]));
  const waiting = new Set(frame?.waiting);
  return (
    <div className="rounded-lg border border-line bg-paper p-3.5">
      <p className="text-[0.82rem] font-semibold text-ink">{title}</p>
      <p className="text-[0.72rem] text-muted">{sub}</p>
      <dl className="mt-2.5 grid grid-cols-3 gap-2 text-center">
        {[
          ["evictions", frame?.preemptions ?? 0],
          ["tokens redone", frame?.recomputed ?? 0],
          ["steps to finish", totalSteps],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-md bg-surface px-1 py-1.5">
            <dd className="font-mono text-[1.05rem] font-semibold text-ink tnum">{value}</dd>
            <dt className="text-[0.66rem] leading-tight text-muted">{label}</dt>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-center gap-2 text-[0.7rem] text-muted">
        <span className="w-16 shrink-0">KV blocks</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="img" aria-label={`${used} of ${pool} blocks in use`}>
          <div className="h-full rounded-full bg-viz-1" style={{ width: `${(used / pool) * 100}%` }} />
        </div>
        <span className="w-12 text-right font-mono tnum">
          {used}/{pool}
        </span>
      </div>
      <ul className="mt-2 space-y-1">
        {Array.from({ length: requests }, (_, id) => {
          const blocks = held.get(id) ?? 0;
          const state = evicted.has(id) ? "evicted" : held.has(id) ? (dropped.has(id) ? "no drafts" : "running") : waiting.has(id) ? "waiting" : "done";
          return (
            <li key={id} className="flex items-center gap-2 text-[0.72rem]">
              <span className="w-7 shrink-0 font-mono text-muted">{name(id)}</span>
              <div className="relative h-3 flex-1 rounded-sm bg-surface">
                <div
                  className={`absolute inset-y-0 left-0 rounded-sm ${evicted.has(id) ? "bg-viz-2" : "bg-viz-1"}`}
                  style={{ width: `${((evicted.has(id) ? 2 : blocks) / pool) * 100}%`, opacity: state === "no drafts" ? 0.55 : 1 }}
                />
              </div>
              <span className={`w-16 shrink-0 text-right ${state === "evicted" ? "font-semibold text-ink" : "text-muted"}`}>{state}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 min-h-[2.6rem] text-[0.75rem] leading-snug text-ink">{frame ? describe(frame.events) : ""}</p>
    </div>
  );
}

export function SchedulerLab() {
  const id = useId();
  const [pool, setPool] = useState(28);
  const [requests, setRequests] = useState(8);
  const [k, setK] = useState(3);
  const [acceptance, setAcceptance] = useState(0.5);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const runs = useMemo(
    () =>
      POLICIES.map(({ policy }) =>
        simulate({ blockSize: 16, poolBlocks: pool, requests, promptTokens: 40, outputTokens: 120, k, acceptance, policy }),
      ),
    [pool, requests, k, acceptance],
  );
  const maxStep = Math.max(...runs.map((r) => r.frames.length)) - 1;
  const at = Math.min(step, maxStep);

  // Changing the scenario restarts playback from the first step.
  const restart = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setStep(0);
    setPlaying(false);
  };
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => (s >= maxStep ? (setPlaying(false), s) : s + 1)), 140);
    return () => clearInterval(t);
  }, [playing, maxStep]);

  const nextEviction = () => {
    const f = runs[0]!.frames.findIndex((fr, i) => i > at && fr.events.some((e) => e.kind === "evict"));
    if (f >= 0) setStep(f);
  };
  const slider = "w-full accent-[var(--accent)]";

  return (
    <div className="rounded-xl border border-line bg-surface p-4 font-sans sm:p-5">
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted">Try it: a KV pool under pressure</p>
      <p className="mt-1 text-[0.85rem] text-muted">
        Both sides run the same requests with the same accepted drafts. Only the decision on a full pool differs. Each
        request has a 40-token prompt and writes 120 tokens; a block holds 16.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
        <label className="text-[0.75rem] text-muted">
          KV pool: <span className="font-mono text-ink">{pool} blocks</span>
          <input type="range" min={24} max={48} step={4} value={pool} onChange={(e) => restart(setPool)(+e.target.value)} className={slider} />
        </label>
        <label className="text-[0.75rem] text-muted">
          Requests: <span className="font-mono text-ink">{requests}</span>
          <input type="range" min={4} max={8} value={requests} onChange={(e) => restart(setRequests)(+e.target.value)} className={slider} />
        </label>
        <label className="text-[0.75rem] text-muted">
          Drafts per step: <span className="font-mono text-ink">{k}</span>
          <input type="range" min={0} max={6} value={k} onChange={(e) => restart(setK)(+e.target.value)} className={slider} />
        </label>
        <label className="text-[0.75rem] text-muted" htmlFor={`${id}-acc`}>
          Drafts accepted
          <select
            id={`${id}-acc`}
            value={acceptance}
            onChange={(e) => restart(setAcceptance)(+e.target.value)}
            className="mt-1 block w-full rounded border border-line bg-paper px-1.5 py-1 text-ink"
          >
            <option value={0.2}>20% (poor drafter)</option>
            <option value={0.5}>50%</option>
            <option value={0.8}>80% (good drafter)</option>
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setPlaying((p) => !p)} className="rounded-md border border-line bg-paper px-3 py-1.5 text-[0.8rem] font-medium text-ink hover:border-line-strong">
          {playing ? "Pause" : at >= maxStep ? "Replay" : "Play"}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }} aria-label="Previous step" className="rounded-md border border-line bg-paper px-2.5 py-1.5 text-[0.8rem] text-ink hover:border-line-strong">
          ←
        </button>
        <button type="button" onClick={() => { setPlaying(false); setStep((s) => Math.min(maxStep, s + 1)); }} aria-label="Next step" className="rounded-md border border-line bg-paper px-2.5 py-1.5 text-[0.8rem] text-ink hover:border-line-strong">
          →
        </button>
        <button type="button" onClick={() => { setPlaying(false); nextEviction(); }} className="rounded-md border border-line bg-paper px-3 py-1.5 text-[0.8rem] text-ink hover:border-line-strong">
          Next eviction on the left
        </button>
        <label className="ml-auto flex min-w-48 flex-1 items-center gap-2 text-[0.75rem] text-muted">
          <span className="whitespace-nowrap">
            Step <span className="font-mono text-ink tnum">{at + 1}</span>
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0, maxStep)}
            value={at}
            onChange={(e) => { setPlaying(false); setStep(+e.target.value); }}
            aria-label="Scheduler step"
            className={slider}
          />
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {POLICIES.map((p, i) => (
          <Panel
            key={p.policy}
            frame={runs[i]!.frames[Math.min(at, runs[i]!.frames.length - 1)]}
            title={p.title}
            sub={p.sub}
            requests={requests}
            pool={pool}
            totalSteps={runs[i]!.steps}
          />
        ))}
      </div>
      <p className="mt-3 text-[0.72rem] leading-snug text-muted">
        A toy model of the scheduling loop, not vLLM itself: no chunked prefill, token budget, async scheduling or timing.
        Orange marks a request evicted in this step.
      </p>
    </div>
  );
}
