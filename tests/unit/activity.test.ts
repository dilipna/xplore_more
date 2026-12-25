import { describe, expect, it } from "vitest";
import { activityLayout, dayNumber, getActivity, type Activity } from "@/lib/activity";

const item = (date: string, kind: Activity["kind"], key: string): Activity => ({ key, date, kind, title: key, url: "/" });

describe("activity", () => {
  it("lists posts, notes and merged PRs newest first", () => {
    const all = getActivity();
    expect(new Set(all.map((a) => a.kind))).toEqual(new Set(["post", "note", "merged"]));
    expect(new Set(all.map((a) => a.key)).size).toBe(all.length);
    for (let i = 1; i < all.length; i++) expect(all[i - 1]!.date >= all[i]!.date).toBe(true);
  });

  it("puts one dot per item in its day's column, stacked without gaps", () => {
    const l = activityLayout([item("2026-12-03", "note", "n"), item("2026-12-03", "merged", "m"), item("2026-12-01", "post", "p")])!;
    expect(l.days).toBe(3);
    expect(l.levels).toBe(2);
    expect(l.dots.map((d) => [d.key, d.col, d.level])).toEqual([["m", 2, 0], ["p", 0, 0], ["n", 2, 1]]);
  });

  it("keeps only the last maxDays days and counts days across a month end", () => {
    expect(dayNumber("2026-12-01") - dayNumber("2026-11-30")).toBe(1);
    const l = activityLayout([item("2026-01-01", "post", "old"), item("2026-12-31", "post", "new")], 90)!;
    expect(l.days).toBe(90);
    expect(l.dots.map((d) => d.key)).toEqual(["new"]);
  });

  it("draws nothing for nothing", () => expect(activityLayout([])).toBeNull());
});
