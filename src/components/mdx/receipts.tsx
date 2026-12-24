import type { ReactNode } from "react";
import { formatNumber, loadSource, numberAt, readManifest, receipt, type NumberFormat } from "@/lib/receipts";
import { mergeTiming, ossStats } from "@/lib/oss";

type MetricProps = NumberFormat & {
  /** "set/key", e.g. "xploremore/search" */
  src: string;
  /** JSON Pointer into the file, e.g. "/summary/hybrid/ndcg@10/mean" */
  path: string;
};

/**
 * A number read from its source data at build time, linked to the exact file, commit and
 * line. A wrong path fails the build, so a post can't quote a number the data doesn't hold.
 */
export function Metric({ src, path, ...format }: MetricProps) {
  const { value, url, label } = numberAt(src, path);
  return (
    <a className="metric" href={url} title={`Source: ${label}`}>
      <data value={String(value)}>{formatNumber(value, format)}</data>
      <span className="sr-only"> (source: {label})</span>
    </a>
  );
}

type RangeProps = NumberFormat & {
  src: string;
  /** Pointer to the object or array holding the bounds. */
  path: string;
  lo?: string;
  hi?: string;
};

/** A confidence interval, rendered "[lo, hi]", from `${path}/lo` and `${path}/hi`. */
export function Range({ src, path, lo = "lo", hi = "hi", ...format }: RangeProps) {
  const a = numberAt(src, `${path}/${lo}`);
  const b = numberAt(src, `${path}/${hi}`);
  return (
    <a className="metric" href={a.url} title={`Source: ${a.label}`}>
      [{formatNumber(a.value, format)}, {formatNumber(b.value, format)}]
      <span className="sr-only"> (source: {a.label})</span>
    </a>
  );
}

/** Counts from the open-source snapshot, so prose never goes stale. */
export function OssCount({ kind }: { kind: "merged" | "open" | "repos" }) {
  const s = ossStats();
  const n = kind === "merged" ? s.merged : kind === "open" ? s.open : s.mergedRepos;
  return (
    <a className="metric" href="/open-source" title={`From the GitHub snapshot of ${s.asOf}`}>
      {n}
    </a>
  );
}

/** The length of an array in the data, e.g. how many queries returned nothing. */
export function Count({ src, path }: { src: string; path: string }) {
  const r = receipt(src, path);
  if (!Array.isArray(r.value)) throw new Error(`<Count src="${src}" path="${path}">: not an array`);
  return (
    <a className="metric" href={r.url} title={`Source: ${r.label}`}>
      {r.value.length}
      <span className="sr-only"> (source: {r.label})</span>
    </a>
  );
}

/**
 * A link to source code in the same repo and commit as a receipts set, so prose about code
 * points at exactly the version the numbers came from.
 */
export function Src({ set, path, lines, children }: { set: string; path: string; lines?: string; children?: ReactNode }) {
  const m = readManifest(set);
  if (!m.repo || !m.commit) throw new Error(`<Src set="${set}">: this set has no repo to link into`);
  const anchor = lines ? `#L${lines.replace("-", "-L")}` : "";
  return <a href={`https://github.com/${m.repo}/blob/${m.commit}/${path}${anchor}`}>{children ?? <code>{path.split("/").pop()}</code>}</a>;
}

/** Timing and outcome stats computed from the GitHub snapshot. */
export function OssStat({ kind }: { kind: "median-days-to-merge" | "fastest-merge-days" | "slowest-merge-days" | "closed" }) {
  const t = mergeTiming();
  const s = ossStats();
  const value =
    kind === "closed"
      ? String(t.closed)
      : `${(kind === "median-days-to-merge" ? t.medianDays : kind === "fastest-merge-days" ? t.fastestDays : t.slowestDays).toFixed(1)}\u00a0days`;
  return (
    <a className="metric" href="/open-source" title={`Computed from the GitHub snapshot of ${s.asOf}`}>
      {value}
    </a>
  );
}

/** KV cache bytes per token for a model, computed from its vendored config.json. */
export function KvPerToken({ id, bytes = 2 }: { id: string; bytes?: number }) {
  const models = loadModelShapes();
  const i = models.findIndex((m) => m.id === id);
  if (i < 0) throw new Error(`<KvPerToken id="${id}">: not in content/data/models/configs.json`);
  const m = models[i]!;
  const kib = (2 * m.layers * m.kv_heads * m.head_dim * bytes) / 1024;
  return (
    <a className="metric" href={`https://huggingface.co/${m.id}/blob/${m.revision}/config.json`} title={`${m.layers} layers × ${m.kv_heads} KV heads × ${m.head_dim} dims, from ${m.id}'s config.json`}>
      {kib.toLocaleString("en-US", { maximumFractionDigits: 1 })}&nbsp;KiB
    </a>
  );
}

function loadModelShapes() {
  return loadSource("models/configs").json as Array<{ id: string; revision: string; layers: number; kv_heads: number; head_dim: number }>;
}
