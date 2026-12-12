import type { PrStatus } from "@/lib/oss";
import { GitMergeIcon, GitPullIcon } from "./icons";

const STYLE: Record<PrStatus, string> = {
  merged: "bg-accent-soft text-accent",
  open: "bg-blue-soft text-blue",
  closed: "bg-line text-muted",
};

export function StatusChip({ status, className = "" }: { status: PrStatus; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[0.68rem] font-medium uppercase leading-4 tracking-wide ${STYLE[status]} ${className}`}
    >
      {status === "merged" ? <GitMergeIcon size={12} /> : <GitPullIcon size={12} />}
      {status}
    </span>
  );
}
