"use client";

import { useId, useState } from "react";
import { GIB, planMemory, type ModelShape } from "@/lib/kv-cache";

const GPUS = [
  { name: "RTX 3050 Ti Laptop (4 GB)", gib: 4 },
  { name: "RTX 4090 / L4 (24 GB)", gib: 24 },
  { name: "A100 40 GB", gib: 40 },
  { name: "A100 / H100 80 GB", gib: 80 },
];
const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const gib = (b: number) => `${fmt(b / GIB, 2)} GiB`;

export function KvCalculator({ models, measured }: { models: ModelShape[]; measured: { gib: number; tokens: number } }) {
  const id = useId();
  const [mi, setMi] = useState(0);
  const [gpu, setGpu] = useState(0);
  const [count, setCount] = useState(1);
  const [util, setUtil] = useState(0.7);
  const [overhead, setOverhead] = useState(0.26);
  const [wBytes, setWBytes] = useState(2);
  const [kvBytes, setKvBytes] = useState(2);
  const [prompt, setPrompt] = useState(1000);
  const [output, setOutput] = useState(200);
  const m = models[mi]!;
  const total = GPUS[gpu]!.gib * count;
  const p = planMemory(m, { gpuGiB: total, utilization: util, overheadGiB: overhead, weightBytes: wBytes, kvBytes, prompt, output });
  const fits = p.weightsBytes + overhead * GIB <= total * util * GIB;
  const parts = [
    { label: "weights", bytes: Math.min(p.weightsBytes, total * GIB), cls: "bg-viz-muted" },
    { label: "overhead", bytes: overhead * GIB, cls: "bg-line-strong" },
    { label: "KV cache", bytes: p.cacheBytes, cls: "bg-viz-1" },
    { label: "kept free", bytes: Math.max(0, total * (1 - util) * GIB), cls: "bg-transparent" },
  ];
  const isMyServer = mi === 0 && gpu === 0 && count === 1 && util === 0.7 && overhead === 0.26 && wBytes === 2 && kvBytes === 2;
  const select = "mt-1 block w-full rounded border border-line bg-paper px-1.5 py-1 text-[0.8rem] text-ink";
  const label = "text-[0.75rem] text-muted";

  return (
    <div className="rounded-xl border border-line bg-surface p-4 font-sans sm:p-5">
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-muted">Try it: how many tokens fit</p>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <label className={label}>
          Model
          <select value={mi} onChange={(e) => setMi(+e.target.value)} className={select}>
            {models.map((x, i) => (
              <option key={x.id} value={i}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          GPU
          <select value={gpu} onChange={(e) => setGpu(+e.target.value)} className={select}>
            {GPUS.map((g, i) => (
              <option key={g.name} value={i}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          GPUs (tensor parallel)
          <select value={count} onChange={(e) => setCount(+e.target.value)} className={select}>
            {[1, 2, 4, 8].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Weights
          <select value={wBytes} onChange={(e) => setWBytes(+e.target.value)} className={select}>
            <option value={2}>16-bit</option>
            <option value={1}>8-bit</option>
            <option value={0.5}>4-bit</option>
          </select>
        </label>
        <label className={label}>
          KV cache
          <select value={kvBytes} onChange={(e) => setKvBytes(+e.target.value)} className={select}>
            <option value={2}>16-bit</option>
            <option value={1}>8-bit (fp8)</option>
          </select>
        </label>
        <label className={label}>
          <span>
            gpu_memory_utilization <span className="font-mono text-ink">{util.toFixed(2)}</span>
          </span>
          <input type="range" min={0.5} max={0.95} step={0.05} value={util} onChange={(e) => setUtil(+e.target.value)} className="mt-1 w-full accent-[var(--accent)]" />
        </label>
        <label className={label}>
          <span>
            Overhead <span className="font-mono text-ink">{overhead.toFixed(2)} GiB</span>
          </span>
          <input type="range" min={0} max={4} step={0.01} value={overhead} onChange={(e) => setOverhead(+e.target.value)} className="mt-1 w-full accent-[var(--accent)]" />
        </label>
        <label className={label} htmlFor={`${id}-p`}>
          Prompt tokens
          <input id={`${id}-p`} type="number" min={1} max={200000} value={prompt} onChange={(e) => setPrompt(Math.max(1, +e.target.value || 1))} className={select} />
        </label>
        <label className={label} htmlFor={`${id}-o`}>
          Output tokens
          <input id={`${id}-o`} type="number" min={1} max={100000} value={output} onChange={(e) => setOutput(Math.max(1, +e.target.value || 1))} className={select} />
        </label>
      </div>

      <p className="mt-4 rounded-md bg-paper px-3 py-2 font-mono text-[0.78rem] leading-relaxed text-ink">
        2 × {m.layers} layers × {m.kv_heads} KV heads × {m.head_dim} dims × {kvBytes} bytes = {fmt(p.perToken / 1024, 1)} KiB per token
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2" aria-live="polite">
        {[
          ["KV cache", fits ? gib(p.cacheBytes) : "none"],
          ["tokens of cache", fits ? fmt(p.tokens) : "0"],
          [`full requests at once`, fits ? fmt(p.concurrent) : "0"],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg border border-line bg-paper px-2 py-2.5">
            <p className="text-[1.25rem] font-semibold leading-tight text-ink sm:text-[1.45rem]">{v}</p>
            <p className="text-[0.7rem] leading-tight text-muted">{l}</p>
          </div>
        ))}
      </div>
      {!fits ? (
        <p className="mt-2 text-[0.8rem] font-medium text-warn">The weights and overhead don&apos;t fit in the memory vLLM may use. Add GPUs or quantize.</p>
      ) : null}

      <div className="mt-4">
        <div className="flex h-7 w-full overflow-hidden rounded-md border border-line" role="img" aria-label={`GPU memory: ${parts.map((x) => `${x.label} ${gib(x.bytes)}`).join(", ")}`}>
          {parts.map((x) =>
            x.bytes > 0 ? <div key={x.label} className={`${x.cls} border-r-2 border-surface last:border-r-0`} style={{ width: `${(x.bytes / (total * GIB)) * 100}%` }} /> : null,
          )}
        </div>
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.72rem] text-muted">
          {parts.map((x) => (
            <li key={x.label} className="flex items-center gap-1.5">
              <span aria-hidden className={`inline-block size-2.5 rounded-sm border border-line ${x.cls}`} />
              {x.label} <span className="font-mono text-ink">{gib(x.bytes)}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-3 text-[0.75rem] leading-snug text-muted">
        {isMyServer ? (
          <>
            This is the server I ran. vLLM logged {fmt(measured.gib, 2)} GiB of KV cache and {fmt(measured.tokens)} tokens; the
            formula above gives {fmt(p.tokens)}.
          </>
        ) : (
          <>
            Each full request holds {fmt(p.blocksPerRequest)} blocks of 16 tokens. Overhead covers activations, CUDA graphs and
            the runtime; on my 4 GB card it was 0.26 GiB, and it grows on bigger GPUs.
          </>
        )}{" "}
        Tensor parallelism splits weights and cache across GPUs, so this treats their memory as one pool.
      </p>
    </div>
  );
}
