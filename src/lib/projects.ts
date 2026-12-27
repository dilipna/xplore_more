// What I'm building, read from GitHub (content/oss/repos.json, refreshed by scripts/oss-sync.ts):
// my own repositories, the projects that merged my code, and the last 30 days.

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import { z } from "zod";
import { getAbout } from "./about";
import { dayNumber } from "./activity";
import { getNotes, getPosts } from "./content";
import { COLORS, type Drawing } from "./drawings";
import { getHidden } from "./github";
import { getContributions } from "./oss";
import { site } from "@/site.config";

const Repo = z.object({
  name: z.string(),
  nameWithOwner: z.string(),
  description: z.string().nullable(),
  url: z.url(),
  homepage: z.string().nullable(),
  language: z.string().nullable(),
  createdAt: z.string(),
  pushedAt: z.string(),
  stars: z.number(),
  archived: z.boolean(),
  /** My commits per week, oldest first; the last one is the seven days up to the sync. */
  weeks: z.array(z.number().int().min(0)).min(1),
  last30: z.number(),
});
const RepoFile = z.object({ generated_at: z.string(), user: z.string(), repos: z.array(Repo) });

export type Repo = z.infer<typeof Repo>;

export const getRepoData = cache(() =>
  RepoFile.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "oss", "repos.json"), "utf8"))),
);

/** Every repository of mine that isn't hidden or archived. */
export function getRepos(): Repo[] {
  const hidden = getHidden();
  return getRepoData().repos.filter((r) => !r.archived && !hidden.repos.has(r.nameWithOwner.toLowerCase()));
}

export type Project = Repo & { title: string; summary: string; live: string | null };

/**
 * The ones named on the About page come first, in that order and with that summary. Every other
 * repository appears by itself once it has a description on GitHub.
 */
export function getProjects(): { main: Project[]; more: Project[] } {
  const repos = getRepos();
  const key = (url: string) => url.toLowerCase().replace(/\/+$/, "");
  const main = getAbout().projects.flatMap((p) => {
    const r = p.code ? repos.find((x) => key(x.url) === key(p.code!)) : undefined;
    return r ? [{ ...r, title: p.name, summary: p.summary, live: p.url ?? r.homepage }] : [];
  });
  const taken = new Set(main.map((p) => p.nameWithOwner));
  const more = repos
    .filter((r) => !taken.has(r.nameWithOwner) && r.description)
    .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt))
    .map((r) => ({ ...r, title: r.name, summary: r.description!, live: r.homepage }));
  return { main, more };
}

const LANGUAGE_COLORS: Record<string, string> = {
  Python: COLORS.blue,
  TypeScript: COLORS.violet,
  JavaScript: COLORS.gold,
  HTML: COLORS.orange,
  "Jupyter Notebook": COLORS.magenta,
};
export const languageColor = (language: string | null): string => LANGUAGE_COLORS[language ?? ""] ?? COLORS.green;

/** One bar per week on a square-root scale; a quiet week is a dash, so the gaps show too. */
export function weekStrip(weeks: number[], max: number, color: string): Drawing {
  const h = 40;
  const pitch = 10;
  const rect = (i: number, height: number) => `M${i * pitch} ${(h - height).toFixed(1)}h8v${height.toFixed(1)}h-8z`;
  const bars = weeks.map((n, i) => (n ? rect(i, Math.max(4, Math.sqrt(n / max) * h)) : "")).join("");
  const quiet = weeks.map((n, i) => (n ? "" : rect(i, 2))).join("");
  return {
    w: weeks.length * pitch,
    h,
    shapes: [
      { d: quiet, fill: "#b9bfc3" },
      { d: bars, fill: color },
    ],
    caption: `${weeks.reduce((a, b) => a + b, 0)} commits over ${weeks.length} weeks`,
  };
}

/** The tallest week across every repository, so the strips can be compared. */
export const busiestWeek = (): number => Math.max(1, ...getRepos().flatMap((r) => r.weeks));

export type MergedProject = { repo: string; owner: string; name: string; count: number; stars: number; url: string };

/** Projects I don't maintain that have merged my code, most starred first. */
export function mergedProjects(): MergedProject[] {
  const byRepo = new Map<string, MergedProject>();
  for (const c of getContributions()) {
    if (c.status !== "merged") continue;
    const id = c.repo.toLowerCase();
    const found = byRepo.get(id);
    if (found) found.count++;
    else {
      const [owner, name] = c.repo.split("/") as [string, string];
      const query = encodeURIComponent(`is:pr is:merged author:${site.github}`);
      byRepo.set(id, { repo: c.repo, owner, name, count: 1, stars: c.stars, url: `https://github.com/${c.repo}/pulls?q=${query}` });
    }
  }
  return [...byRepo.values()].sort((a, b) => b.stars - a.stars || a.repo.localeCompare(b.repo));
}

/** The `days` up to the last sync. */
export function recentActivity(days = 30) {
  const asOf = getRepoData().generated_at.slice(0, 10);
  const after = dayNumber(asOf) - days;
  const recent = (date: string) => dayNumber(date) > after;
  const prs = getContributions();
  const active = getRepos()
    .filter((r) => r.last30 > 0)
    .sort((a, b) => b.last30 - a.last30);
  return {
    asOf,
    days,
    merged: prs.filter((c) => c.status === "merged" && recent(c.date)),
    inReview: prs.filter((c) => c.status === "open").length,
    commits: active.reduce((n, r) => n + r.last30, 0),
    active,
    posts: getPosts().filter((p) => !p.draft && recent(p.date)),
    notes: getNotes().filter((n) => !n.draft && recent(n.date)),
  };
}
