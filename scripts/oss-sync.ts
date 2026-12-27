// Reads public GitHub and writes two files the site is built from:
//
//   content/oss/snapshot.json  every PR listed in contributions.yaml, plus every merged or open PR
//                              in other people's projects that isn't listed yet
//   content/oss/repos.json     my public repositories and the days I committed to them
//
// Nothing private is asked for: searches say is:public, the repository list says privacy: PUBLIC,
// and anything GitHub still marks private is dropped.
//
// It never fails a deploy: without a token, or on any API error, it keeps the committed files
// and exits 0. Pass --strict locally to exit 1 on problems instead.
//
// Usage: GITHUB_TOKEN=... node scripts/oss-sync.ts [--strict]

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import YAML from "yaml";
import { site } from "../src/site.config.ts";

const ROOT = join(import.meta.dirname, "..");
const OSS = join(ROOT, "content", "oss");
const strict = process.argv.includes("--strict");
/** How far back the commit strips go. */
export const WEEKS = 26;

function bail(message: string): never {
  console.warn(`oss-sync: ${message}; keeping the committed data.`);
  process.exit(strict ? 1 : 0);
}

const token = process.env.GITHUB_TOKEN;
if (!token) bail("GITHUB_TOKEN is not set");

async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "blog-oss-sync" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) bail(`GitHub answered HTTP ${res.status}`);
    const body = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
    if (body.errors?.length) bail(`GraphQL errors: ${body.errors.map((e) => e.message).join("; ")}`);
    if (!body.data) bail("empty GraphQL response");
    return body.data;
  } catch (err) {
    bail(`request failed (${(err as Error).message})`);
  }
}

type Page = { hasNextPage: boolean; endCursor: string | null };
type Count = { totalCount: number };
type RawPR = {
  title: string;
  state: "MERGED" | "OPEN" | "CLOSED";
  url: string;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  additions: number;
  deletions: number;
  changedFiles: number;
  commits: Count;
  reviews: Count;
  reviewThreads: Count;
  comments: Count;
};
type RawRepo = {
  nameWithOwner: string;
  isPrivate: boolean;
  stargazerCount: number;
  description: string | null;
  url: string;
  primaryLanguage: { name: string } | null;
};
type Found = RawPR & { number: number; repository: RawRepo };

const PR_FIELDS =
  "title state url createdAt mergedAt closedAt additions deletions changedFiles " +
  "commits { totalCount } reviews { totalCount } reviewThreads { totalCount } comments { totalCount }";
const REPO_FIELDS = "nameWithOwner isPrivate stargazerCount description url primaryLanguage { name }";

const pr = (p: RawPR) => ({
  title: p.title,
  state: p.state,
  url: p.url,
  createdAt: p.createdAt,
  mergedAt: p.mergedAt,
  closedAt: p.closedAt,
  additions: p.additions,
  deletions: p.deletions,
  changedFiles: p.changedFiles,
  commits: p.commits.totalCount,
  reviews: p.reviews.totalCount,
  reviewThreads: p.reviewThreads.totalCount,
  comments: p.comments.totalCount,
});
const repoFacts = (r: RawRepo) => ({
  stars: r.stargazerCount,
  description: r.description,
  url: r.url,
  language: r.primaryLanguage?.name ?? null,
});

// ------------------------------------------------------------------ the pull requests I listed
const listed = (YAML.parse(readFileSync(join(OSS, "contributions.yaml"), "utf8")) as Array<{ pr: string }>).map((e) => {
  const m = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(e.pr);
  if (!m) bail(`bad pr reference "${e.pr}" (want owner/repo#123)`);
  return { key: e.pr, owner: m[1]!, name: m[2]!, number: Number(m[3]) };
});

const byRepo = new Map<string, typeof listed>();
for (const p of listed) {
  const k = `${p.owner}/${p.name}`;
  byRepo.set(k, [...(byRepo.get(k) ?? []), p]);
}
const repoBlocks = [...byRepo.values()].map((group, r) => {
  const { owner, name } = group[0]!;
  const pulls = group.map((p) => `p${p.number}: pullRequest(number: ${p.number}) { ${PR_FIELDS} }`).join("\n    ");
  return `r${r}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
    ${REPO_FIELDS}
    ${pulls}
  }`;
});
const data = await graphql<Record<string, (RawRepo & Record<string, unknown>) | null>>(`query { ${repoBlocks.join("\n  ")} }`);

const prs: Record<string, ReturnType<typeof pr>> = {};
const repos: Record<string, ReturnType<typeof repoFacts>> = {};
[...byRepo.values()].forEach((group, r) => {
  const repo = data[`r${r}`];
  if (!repo) bail(`repository ${group[0]!.owner}/${group[0]!.name} not found`);
  repos[repo.nameWithOwner] = repoFacts(repo);
  for (const p of group) {
    const found = repo[`p${p.number}`] as RawPR | null;
    if (!found) bail(`${p.key} not found`);
    // Keyed as listed in the YAML, even if the repo has since been renamed.
    prs[p.key] = pr(found);
    if (repo.nameWithOwner.toLowerCase() !== `${p.owner}/${p.name}`.toLowerCase()) {
      console.warn(`oss-sync: ${p.key} now lives at ${repo.nameWithOwner}; consider updating the YAML.`);
    }
  }
});

// ------------------------------------------------------------------ the ones I haven't listed yet
async function search(q: string): Promise<Found[]> {
  const out: Found[] = [];
  let cursor: string | null = null;
  do {
    const res: { search: { pageInfo: Page; nodes: Found[] } } = await graphql(
      `query($q: String!, $cursor: String) {
        search(query: $q, type: ISSUE, first: 100, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          nodes { ... on PullRequest { number repository { ${REPO_FIELDS} } ${PR_FIELDS} } }
        }
      }`,
      { q, cursor },
    );
    out.push(...res.search.nodes);
    cursor = res.search.pageInfo.hasNextPage ? res.search.pageInfo.endCursor : null;
  } while (cursor);
  return out.filter((n) => !n.repository.isPrivate);
}

// Compare by URL, so a listed PR in a renamed repository isn't counted twice.
const listedUrls = new Set(Object.values(prs).map((p) => p.url.toLowerCase()));
const missing: { merged: string[]; open: string[] } = { merged: [], open: [] };
for (const kind of ["merged", "open"] as const) {
  for (const n of await search(`is:pr is:public is:${kind} author:${site.github} -user:${site.github}`)) {
    if (listedUrls.has(n.url.toLowerCase())) continue;
    const key = `${n.repository.nameWithOwner}#${n.number}`;
    prs[key] = pr(n);
    repos[n.repository.nameWithOwner] ??= repoFacts(n.repository);
    missing[kind].push(key);
  }
  missing[kind].sort();
}

// ------------------------------------------------------------------ my own repositories
type OwnRepo = {
  name: string;
  nameWithOwner: string;
  isPrivate: boolean;
  isArchived: boolean;
  description: string | null;
  url: string;
  homepageUrl: string | null;
  createdAt: string;
  pushedAt: string;
  stargazerCount: number;
  primaryLanguage: { name: string } | null;
};
const own: OwnRepo[] = [];
let authorId = "";
let cursor: string | null = null;
do {
  const res: { user: { id: string; repositories: { pageInfo: Page; nodes: OwnRepo[] } } } = await graphql(
    `query($login: String!, $cursor: String) {
      user(login: $login) {
        id
        repositories(first: 100, after: $cursor, privacy: PUBLIC, isFork: false, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
          pageInfo { hasNextPage endCursor }
          nodes { name nameWithOwner isPrivate isArchived description url homepageUrl createdAt pushedAt stargazerCount primaryLanguage { name } }
        }
      }
    }`,
    { login: site.github, cursor },
  );
  authorId = res.user.id;
  own.push(...res.user.repositories.nodes.filter((r) => !r.isPrivate));
  cursor = res.user.repositories.pageInfo.hasNextPage ? res.user.repositories.pageInfo.endCursor : null;
} while (cursor);

const now = new Date();
const DAY = 86_400_000;
const since = new Date(now.getTime() - WEEKS * 7 * DAY).toISOString();

/** Dates of the commits I authored on the default branch. Bot commits aren't mine, so they aren't counted. */
async function commitDates(name: string): Promise<number[]> {
  const out: number[] = [];
  let after: string | null = null;
  do {
    type History = { pageInfo: Page; nodes: Array<{ committedDate: string }> };
    const res: { repository: { defaultBranchRef: { target: { history: History } } | null } } = await graphql(
      `query($owner: String!, $name: String!, $since: GitTimestamp!, $author: ID!, $after: String) {
        repository(owner: $owner, name: $name) {
          defaultBranchRef { target { ... on Commit {
            history(first: 100, after: $after, since: $since, author: { id: $author }) { pageInfo { hasNextPage endCursor } nodes { committedDate } }
          } } }
        }
      }`,
      { owner: site.github, name, since, author: authorId, after },
    );
    const history = res.repository.defaultBranchRef?.target.history;
    if (!history) break; // an empty repository
    out.push(...history.nodes.map((n) => Date.parse(n.committedDate)));
    after = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null;
  } while (after);
  return out;
}

const repoData = await Promise.all(
  own.map(async (r) => {
    const dates = await commitDates(r.name);
    const weeks = Array<number>(WEEKS).fill(0);
    let last30 = 0;
    for (const t of dates) {
      const age = Math.max(0, now.getTime() - t);
      const week = Math.floor(age / (7 * DAY));
      if (week < WEEKS) weeks[WEEKS - 1 - week]! += 1;
      if (age < 30 * DAY) last30 += 1;
    }
    return {
      name: r.name,
      nameWithOwner: r.nameWithOwner,
      description: r.description?.trim() || null,
      url: r.url,
      homepage: r.homepageUrl?.startsWith("https://") ? r.homepageUrl : null,
      language: r.primaryLanguage?.name ?? null,
      createdAt: r.createdAt,
      pushedAt: r.pushedAt,
      stars: r.stargazerCount,
      archived: r.isArchived,
      weeks,
      last30,
    };
  }),
);

// ------------------------------------------------------------------ write both, or neither
const sortKeys = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const stamp = { generated_at: now.toISOString(), user: site.github };
writeFileSync(join(OSS, "snapshot.json"), JSON.stringify({ ...stamp, prs: sortKeys(prs), repos: sortKeys(repos), unlisted: missing }, null, 2) + "\n");
const json = JSON.stringify({ ...stamp, repos: repoData }, null, 2).replace(/"weeks": \[[^\]]*\]/g, (m) => m.replace(/\s+/g, "").replace(":", ": "));
writeFileSync(join(OSS, "repos.json"), json + "\n");

const states = Object.values(prs).reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.state]: (acc[p.state] ?? 0) + 1 }), {});
console.log(`oss-sync: ${Object.keys(prs).length} PRs (${Object.entries(states).map(([s, n]) => `${n} ${s.toLowerCase()}`).join(", ")}) in ${Object.keys(repos).length} repos; ${repoData.length} repositories of mine.`);
if (missing.merged.length || missing.open.length) {
  console.log(`oss-sync: shown with their GitHub titles until you add a summary to contributions.yaml: ${[...missing.merged, ...missing.open].join(", ")}`);
}
