import { describe, expect, it } from "vitest";
import { parseHidden } from "@/lib/github";
import { joinContributions, Snapshot } from "@/lib/oss";
import { busiestWeek, getProjects, getRepos, mergedProjects, recentActivity, weekStrip } from "@/lib/projects";

const pr = (url: string, state: "MERGED" | "OPEN" | "CLOSED") => ({
  title: url,
  state,
  url: `https://github.com/${url}`,
  createdAt: "2026-12-01T00:00:00Z",
  mergedAt: state === "MERGED" ? "2026-12-02T00:00:00Z" : null,
  closedAt: null,
  additions: 1,
  deletions: 0,
  changedFiles: 1,
  commits: 1,
  reviews: 0,
  reviewThreads: 0,
  comments: 0,
});

const snap = Snapshot.parse({
  generated_at: "2026-12-03T00:00:00Z",
  user: "me",
  prs: {
    "a/listed#1": pr("a/listed/pull/1", "MERGED"),
    "a/listed#2": pr("a/listed/pull/2", "OPEN"),
    "b/new#3": pr("b/new/pull/3", "MERGED"),
    "b/new#4": pr("b/new/pull/4", "CLOSED"),
    "c/quiet#5": pr("c/quiet/pull/5", "MERGED"),
  },
  repos: {},
  unlisted: { merged: [], open: [] },
});
const listed = [{ pr: "a/listed#1", areas: ["llm-serving"], summary: "A summary of the change." }];
const topics = new Set(["llm-serving", "open-source"]);

describe("unlisted pull requests", () => {
  const all = joinContributions(listed, snap, topics, parseHidden({ hide_repos: ["c/quiet"] }));
  const by = new Map(all.map((c) => [c.key, c]));

  it("appear by themselves once merged or open", () => {
    expect(by.get("b/new#3")).toMatchObject({ status: "merged", auto: true, hidden: false, summary: "", areas: ["open-source"] });
    expect(by.get("a/listed#2")).toMatchObject({ status: "open", auto: true, areas: ["llm-serving"] });
    expect(by.get("a/listed#1")).toMatchObject({ auto: false });
  });

  it("leave out closed ones and anything named in github.yaml", () => {
    expect(by.has("b/new#4")).toBe(false);
    expect(by.get("c/quiet#5")!.hidden).toBe(true);
  });
});

describe("projects", () => {
  it("never include a hidden repository, and only show others that say what they are", () => {
    const { main, more } = getProjects();
    const all = [...main, ...more];
    expect(all.length).toBeGreaterThan(0);
    expect(new Set(all.map((p) => p.nameWithOwner)).size).toBe(all.length);
    expect(all.map((p) => p.nameWithOwner)).not.toContain("dilipna/dilipna");
    for (const p of all) expect(p.summary, p.name).toBeTruthy();
  });

  it("draws one bar or dash per week, inside the box", () => {
    for (const r of getRepos()) {
      const d = weekStrip(r.weeks, busiestWeek(), "#000");
      expect(d.shapes.reduce((n, s) => n + (s.d.match(/M/g)?.length ?? 0), 0)).toBe(r.weeks.length);
      for (const m of d.shapes.map((s) => s.d).join("").matchAll(/M(-?[\d.]+) (-?[\d.]+)h8v([\d.]+)/g)) {
        expect(Number(m[2])).toBeGreaterThanOrEqual(0);
        expect(Number(m[2]) + Number(m[3])).toBeCloseTo(d.h, 1);
      }
    }
  });

  it("orders the projects that merged my code by stars and counts every merged PR once", () => {
    const projects = mergedProjects();
    for (let i = 1; i < projects.length; i++) expect(projects[i - 1]!.stars).toBeGreaterThanOrEqual(projects[i]!.stars);
    expect(new Set(projects.map((p) => p.repo.toLowerCase())).size).toBe(projects.length);
  });

  it("counts only what happened inside the window", () => {
    const r = recentActivity(30);
    const none = recentActivity(0);
    expect(r.merged.length).toBeGreaterThanOrEqual(none.merged.length);
    for (const c of r.merged) expect(c.status).toBe("merged");
    expect(r.commits).toBe(r.active.reduce((n, repo) => n + repo.last30, 0));
  });
});
