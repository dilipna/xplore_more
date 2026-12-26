import type { PrStatus } from "@/lib/oss";

/** The word itself carries the meaning; the colour only helps scanning. */
export function StatusWord({ status }: { status: PrStatus }) {
  return <span className={status === "closed" ? undefined : `${status}-word`}>{status === "open" ? "in review" : status}</span>;
}

/** One sign per step on a square-root scale, so a 3,000-line change still fits next to a 17-line one. */
const signs = (n: number) => Math.ceil(Math.sqrt(n) / 1.5);

export function DiffStat({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className="diffstat" aria-hidden>
      <span className="add">{"+".repeat(signs(additions))}</span>
      <span className="del">{"−".repeat(signs(deletions))}</span>
    </span>
  );
}
