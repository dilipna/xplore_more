import type { PrStatus } from "@/lib/oss";

const STYLE: Record<PrStatus, string> = { merged: "text-merged", open: "text-warn", closed: "text-muted" };

/** The word itself carries the meaning; the colour only helps scanning. */
export function StatusChip({ status }: { status: PrStatus }) {
  return <span className={STYLE[status]}>{status === "open" ? "in review" : status}</span>;
}
