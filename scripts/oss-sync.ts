// Refreshes content/oss/snapshot.json from GitHub: state, title, dates and line counts of each
// PR in content/oss/contributions.yaml, plus repo stars. Also warns about merged or open PRs
// that aren't listed yet.
//
// It never fails a deploy: without a token, or on any API error, it keeps the committed
// snapshot and exits 0. Pass --strict locally to exit 1 on problems instead.
//
// Usage: GITHUB_TOKEN=... node scripts/oss-sync.ts [--strict]

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import YAML from "yaml";
import { site } from "../src/site.config.ts";

const ROOT = join(import.meta.dirname, "..");
const LIST = join(ROOT, "content", "oss", "contributions.yaml");
const SNAPSHOT = join(ROOT, "content", "oss", "snapshot.json");
const strict = process.argv.includes("--strict");

function bail(message: string): never {
  console.warn(`oss-sync: ${message}; keeping the committed snapshot.`);
  process.exit(strict ? 1 : 0);
}

type Listed = { pr: string };
type PR = {
  title: string;
  state: "MERGED" | "OPEN" | "CLOSED";
  url: string;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  additions: number;
  deletions: number;
  changedFiles: number;
  commits: number;
  reviews: number;
  reviewThreads: number;
  comments: number;
};
type Repo = { stars: number; description: string | null; url: string; language: string | null };

const token = process.env.GITHUB_TOKEN;
if (!token) bail("GITHUB_TOKEN is not set");

const listed = (YAML.parse(readFileSync(LIST, "utf8")) as Listed[]).map((e) => {
  const m = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(e.pr);
  if (!m) bail(`bad pr reference "${e.pr}" (want owner/repo#123)`);
  return { key: e.pr, owner: m[1]!, name: m[2]!, number: Number(m[3]) };
});

const byRepo = new Map<string, typeof listed>();
for (const p of listed) {
  const k = `${p.owner}/${p.name}`;
  byRepo.set(k, [...(byRepo.get(k) ?? []), p]);
}

const prFields =
  "title state url createdAt mergedAt closedAt additions deletions changedFiles " +
  "commits { totalCount } reviews { totalCount } reviewThreads { totalCount } comments { totalCount }";
const repoBlocks = [...byRepo.entries()].map(([, prs], r) => {
  const { owner, name } = prs[0]!;
  const pulls = prs.map((p) => `p${p.number}: pullRequest(number: ${p.number}) { ${prFields} }`).join("\n    ");
  return `r${r}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
    nameWithOwner stargazerCount description url primaryLanguage { name }
    ${pulls}
  }`;
});
const search = (q: string, alias: string) =>
  `${alias}: search(query: ${JSON.stringify(q)}, type: ISSUE, first: 100) {
    nodes { ... on PullRequest { number repository { nameWithOwner } } }
  }`;
const query = `query {
  ${repoBlocks.join("\n  ")}
  ${search(`is:pr is:merged author:${site.github} -user:${site.github}`, "merged")}
  ${search(`is:pr is:open author:${site.github} -user:${site.github}`, "open")}
}`;

let data: Record<string, unknown>;
try {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "blog-oss-sync" },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) bail(`GitHub answered HTTP ${res.status}`);
  const body = (await res.json()) as { data?: Record<string, unknown>; errors?: Array<{ message: string }> };
  if (body.errors?.length) bail(`GraphQL errors: ${body.errors.map((e) => e.message).join("; ")}`);
  if (!body.data) bail("empty GraphQL response");
  data = body.data;
} catch (err) {
  bail(`request failed (${(err as Error).message})`);
}

const prs: Record<string, PR> = {};
const repos: Record<string, Repo> = {};
[...byRepo.values()].forEach((group, r) => {
  const repo = data[`r${r}`] as Record<string, unknown> | null;
  if (!repo) bail(`repository ${group[0]!.owner}/${group[0]!.name} not found`);
  const nameWithOwner = repo.nameWithOwner as string;
  repos[nameWithOwner] = {
    stars: repo.stargazerCount as number,
    description: (repo.description as string | null) ?? null,
    url: repo.url as string,
    language: (repo.primaryLanguage as { name: string } | null)?.name ?? null,
  };
  for (const p of group) {
    type Count = { totalCount: number };
    const pr = repo[`p${p.number}`] as
      | (Omit<PR, "commits" | "reviews" | "reviewThreads" | "comments"> & {
          commits: Count;
          reviews: Count;
          reviewThreads: Count;
          comments: Count;
        })
      | null;
    if (!pr) bail(`${p.key} not found`);
    // Keyed as listed in the YAML, even if the repo has since been renamed.
    prs[p.key] = {
      title: pr.title,
      state: pr.state,
      url: pr.url,
      createdAt: pr.createdAt,
      mergedAt: pr.mergedAt,
      closedAt: pr.closedAt,
      additions: pr.additions,
      deletions: pr.deletions,
      changedFiles: pr.changedFiles,
      commits: pr.commits.totalCount,
      reviews: pr.reviews.totalCount,
      reviewThreads: pr.reviewThreads.totalCount,
      comments: pr.comments.totalCount,
    };
    if (nameWithOwner.toLowerCase() !== `${p.owner}/${p.name}`.toLowerCase()) {
      console.warn(`oss-sync: ${p.key} now lives at ${nameWithOwner}; consider updating the YAML.`);
    }
  }
});

const listedKeys = new Set(listed.map((p) => p.key.toLowerCase()));
const unlisted = (alias: string) =>
  ((data[alias] as { nodes: Array<{ number: number; repository: { nameWithOwner: string } }> }).nodes ?? [])
    .map((n) => `${n.repository.nameWithOwner}#${n.number}`)
    .filter((k) => !listedKeys.has(k.toLowerCase()))
    .sort();
const missing = { merged: unlisted("merged"), open: unlisted("open") };
for (const [kind, keys] of Object.entries(missing)) {
  if (keys.length) console.warn(`oss-sync: ${kind} PRs not in contributions.yaml: ${keys.join(", ")}`);
}

const sortKeys = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const snapshot = {
  generated_at: new Date().toISOString(),
  user: site.github,
  prs: sortKeys(prs),
  repos: sortKeys(repos),
  unlisted: missing,
};
writeFileSync(SNAPSHOT, JSON.stringify(snapshot, null, 2) + "\n");

const states = Object.values(prs).reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.state]: (acc[p.state] ?? 0) + 1 }), {});
console.log(`oss-sync: ${Object.keys(prs).length} PRs (${Object.entries(states).map(([s, n]) => `${n} ${s.toLowerCase()}`).join(", ")}) in ${Object.keys(repos).length} repos.`);
if (strict && (missing.merged.length || missing.open.length)) process.exit(1);
