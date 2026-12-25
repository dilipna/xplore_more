import type { PrStatus } from "@/lib/oss";

/** The word itself carries the meaning; the colour only helps scanning. */
export function StatusChip({ status }: { status: PrStatus }) {
  return <span className={`pill ${status}`}>{status === "open" ? "in review" : status}</span>;
}
