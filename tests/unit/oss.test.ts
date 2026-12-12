import { describe, expect, it } from "vitest";
import { getAllContributions, getContributions, getSnapshot, mergeTiming, ossStats, prStatus } from "@/lib/oss";

describe("PR status", () => {
  it("is merged only when GitHub says MERGED", () => {
    expect(prStatus("MERGED")).toBe("merged");
    expect(prStatus("OPEN")).toBe("open");
    expect(prStatus("CLOSED")).toBe("closed");
  });

  it("never shows an open or closed PR as merged", () => {
    for (const c of getAllContributions()) {
      const state = getSnapshot().prs[c.key]!.state;
      if (state !== "MERGED") expect(c.status).not.toBe("merged");
      if (c.status === "merged") expect(c.mergedAt).not.toBeNull();
    }
  });

  it("keeps closed PRs out of the ledger unless they opt in", () => {
    expect(getContributions().some((c) => c.status === "closed")).toBe(false);
  });
});

describe("ledger", () => {
  it("has every listed PR in the snapshot, with a known topic", () => {
    expect(() => getAllContributions()).not.toThrow();
  });

  it("computes totals from the data", () => {
    const s = ossStats();
    const merged = getContributions().filter((c) => c.status === "merged");
    expect(s.merged).toBe(merged.length);
    expect(s.mergedRepos).toBe(new Set(merged.map((c) => c.repo.toLowerCase())).size);
    expect(s.firstMerged! <= s.latestMerged!).toBe(true);
  });

  it("computes merge timing that is ordered and non-negative", () => {
    const t = mergeTiming();
    expect(t.fastestDays).toBeGreaterThanOrEqual(0);
    expect(t.fastestDays).toBeLessThanOrEqual(t.medianDays);
    expect(t.medianDays).toBeLessThanOrEqual(t.slowestDays);
  });

  it("gives every row a unique anchor", () => {
    const anchors = getContributions().map((c) => c.anchor);
    expect(new Set(anchors).size).toBe(anchors.length);
  });
});
