import { findContribution } from "@/lib/oss";
import { StatusChip } from "../pr-status";

/** An inline pull-request reference whose status comes from the GitHub snapshot. */
export function PR({ repo, n, label }: { repo: string; n: number; label?: string }) {
  const c = findContribution(repo, n);
  if (!c) {
    throw new Error(`<PR repo="${repo}" n={${n}} />: not in content/oss/contributions.yaml (add it, then run oss-sync)`);
  }
  return (
    <a
      className="pr-chip inline-flex items-baseline gap-1.5 whitespace-nowrap font-sans text-[0.88em] no-underline"
      href={c.url}
      title={c.title}
    >
      <StatusChip status={c.status} className="relative -top-px self-center" />
      <span className="font-medium text-accent underline decoration-accent/40 underline-offset-2">
        {label ?? `${repo.split("/")[1]}#${n}`}
      </span>
    </a>
  );
}
