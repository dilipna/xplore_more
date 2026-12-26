import { findContribution } from "@/lib/oss";
import { StatusWord } from "../pr-status";

/** An inline pull-request reference whose status comes from the GitHub snapshot. */
export function PR({ repo, n, label }: { repo: string; n: number; label?: string }) {
  const c = findContribution(repo, n);
  if (!c) {
    throw new Error(`<PR repo="${repo}" n={${n}} />: not in content/oss/contributions.yaml (add it, then run oss-sync)`);
  }
  return (
    <>
      <a href={c.url} title={c.title}>
        {label ?? `${repo.split("/")[1]}#${n}`}
      </a>{" "}
      (<StatusWord status={c.status} />)
    </>
  );
}
