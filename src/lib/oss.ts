// The open-source ledger: curated list (contributions.yaml) joined with facts from GitHub
// (snapshot.json). Status always comes from the snapshot, never from the YAML.

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import YAML from "yaml";
import { z } from "zod";
import { topicMap } from "./content";

const OSS_DIR = path.join(process.cwd(), "content", "oss");

const Listed = z
  .object({
    pr: z.string().regex(/^[\w.-]+\/[\w.-]+#\d+$/),
    areas: z.array(z.string()).min(1),
    summary: z.string().min(10).max(260),
    writeup: z.string().optional(),
    featured: z.boolean().optional(),
    show: z.boolean().optional(),
  })
  .strict();

const Snapshot = z.object({
  generated_at: z.string(),
  user: z.string(),
  prs: z.record(
    z.string(),
    z.object({
      title: z.string(),
      state: z.enum(["MERGED", "OPEN", "CLOSED"]),
      url: z.url(),
      createdAt: z.string(),
      mergedAt: z.string().nullable(),
      closedAt: z.string().nullable(),
      additions: z.number(),
      deletions: z.number(),
      changedFiles: z.number(),
      commits: z.number(),
      reviews: z.number(),
      reviewThreads: z.number(),
      comments: z.number(),
    }),
  ),
  repos: z.record(
    z.string(),
    z.object({ stars: z.number(), description: z.string().nullable(), url: z.url(), language: z.string().nullable() }),
  ),
  unlisted: z.object({ merged: z.array(z.string()), open: z.array(z.string()) }),
});

export type PrStatus = "merged" | "open" | "closed";

export type Contribution = {
  key: string;
  repo: string;
  number: number;
  anchor: string;
  url: string;
  title: string;
  status: PrStatus;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  /** The date that matters for the row: merged, closed, or opened. YYYY-MM-DD. */
  date: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  areas: string[];
  summary: string;
  writeup?: string;
  featured: boolean;
  stars: number;
  repoDescription: string | null;
  language: string | null;
};

/** GitHub state to display status. A PR is "merged" only if GitHub says MERGED. */
export function prStatus(state: "MERGED" | "OPEN" | "CLOSED"): PrStatus {
  if (state === "MERGED") return "merged";
  if (state === "OPEN") return "open";
  return "closed";
}

export const getSnapshot = cache(() =>
  Snapshot.parse(JSON.parse(fs.readFileSync(path.join(OSS_DIR, "snapshot.json"), "utf8"))),
);

/** Every listed PR joined with GitHub facts; throws if one is missing from the snapshot. */
export const getAllContributions = cache((): Contribution[] => {
  const listed = z.array(Listed).parse(YAML.parse(fs.readFileSync(path.join(OSS_DIR, "contributions.yaml"), "utf8")));
  const snap = getSnapshot();
  const topics = topicMap();
  const seen = new Set<string>();
  return listed.map((e) => {
    if (seen.has(e.pr)) throw new Error(`contributions.yaml lists ${e.pr} twice`);
    seen.add(e.pr);
    const unknown = e.areas.filter((a) => !topics.has(a));
    if (unknown.length) throw new Error(`contributions.yaml ${e.pr}: unknown area(s) ${unknown.join(", ")}`);
    const pr = snap.prs[e.pr];
    if (!pr) throw new Error(`${e.pr} is in contributions.yaml but not in snapshot.json. Run: node scripts/oss-sync.ts`);
    const [repo, num] = e.pr.split("#") as [string, string];
    const r = snap.repos[repo] ?? Object.entries(snap.repos).find(([k]) => k.toLowerCase() === repo.toLowerCase())?.[1];
    const status = prStatus(pr.state);
    const date = (status === "merged" ? pr.mergedAt : status === "closed" ? pr.closedAt : pr.createdAt) ?? pr.createdAt;
    return {
      key: e.pr,
      repo,
      number: Number(num),
      anchor: `${repo.split("/")[1]!.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${num}`,
      url: pr.url,
      title: pr.title,
      status,
      createdAt: pr.createdAt,
      mergedAt: pr.mergedAt,
      closedAt: pr.closedAt,
      date: date.slice(0, 10),
      additions: pr.additions,
      deletions: pr.deletions,
      changedFiles: pr.changedFiles,
      areas: e.areas,
      summary: e.summary,
      writeup: e.writeup,
      featured: e.featured ?? false,
      stars: r?.stars ?? 0,
      repoDescription: r?.description ?? null,
      language: r?.language ?? null,
      // closed-unmerged PRs stay hidden unless explicitly shown
      ...(status === "closed" && e.show !== true ? { hidden: true } : {}),
      ...(e.show === false ? { hidden: true } : {}),
    } as Contribution & { hidden?: boolean };
  });
});

/** What the ledger shows: everything except hidden rows, newest first. */
export function getContributions(): Contribution[] {
  return (getAllContributions() as Array<Contribution & { hidden?: boolean }>)
    .filter((c) => !c.hidden)
    .sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}

export function findContribution(repo: string, n: number): Contribution | undefined {
  const key = `${repo}#${n}`.toLowerCase();
  return getAllContributions().find((c) => c.key.toLowerCase() === key);
}

export type OssStats = {
  merged: number;
  open: number;
  mergedRepos: number;
  firstMerged: string | null;
  latestMerged: string | null;
  linesMerged: number;
  asOf: string;
};

export function ossStats(): OssStats {
  const all = getContributions();
  const merged = all.filter((c) => c.status === "merged");
  const dates = merged.map((c) => c.date).sort();
  return {
    merged: merged.length,
    open: all.filter((c) => c.status === "open").length,
    mergedRepos: new Set(merged.map((c) => c.repo.toLowerCase())).size,
    firstMerged: dates[0] ?? null,
    latestMerged: dates.at(-1) ?? null,
    linesMerged: merged.reduce((n, c) => n + c.additions + c.deletions, 0),
    asOf: getSnapshot().generated_at.slice(0, 10),
  };
}

export type MergeTiming = { medianDays: number; fastestDays: number; slowestDays: number; closed: number };

/** Open-to-merge times across merged PRs, plus how many PRs were closed without merging. */
export function mergeTiming(): MergeTiming {
  const all = getAllContributions();
  const days = all
    .filter((c) => c.status === "merged" && c.mergedAt)
    .map((c) => (Date.parse(c.mergedAt!) - Date.parse(c.createdAt)) / 86_400_000)
    .sort((a, b) => a - b);
  const mid = days.length / 2;
  const median = days.length % 2 ? days[Math.floor(mid)]! : (days[mid - 1]! + days[mid]!) / 2;
  return {
    medianDays: median,
    fastestDays: days[0] ?? 0,
    slowestDays: days.at(-1) ?? 0,
    closed: all.filter((c) => c.status === "closed").length,
  };
}
