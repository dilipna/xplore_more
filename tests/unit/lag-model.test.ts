import { describe, expect, it } from "vitest";
import python from "@content/data/serving/lag-model.json";
import { lag, run, youngPod } from "@/lib/lag-model";

// lag-model.json is the Python model's own output, vendored with a sha256 manifest.

describe("lag model (port of lag_model.py)", () => {
  it.each(python.lag_table.map((r) => [r.n_before, r] as const))("reproduces the PR #3327 table at n=%i", (n, r) => {
    expect(lag(n, false)).toBe(r.lifetime_lag_s);
    expect(lag(n, true)).toBe(r.recent_lag_s);
    expect(youngPod(n)).toBe(r.recent_lag_if_young_pod_s);
  });

  for (const [scrape, rows] of Object.entries(python.lag_by_scrape_interval_s)) {
    it(`reproduces the lags with a ${scrape} s scrape interval`, () => {
      for (const r of rows) {
        expect(lag(r.n_before, false, Number(scrape))).toBeCloseTo(r.lifetime_lag_s, 6);
        expect(lag(r.n_before, true, Number(scrape))).toBeCloseTo(r.recent_lag_s, 6);
      }
    });
  }

  it("reproduces every point of the n=100,000 timeline", () => {
    const ours = [...run(100_000, 700)].filter((p) => p.t >= -60);
    expect(ours).toHaveLength(python.timeline_n_100000.length);
    ours.forEach((p, i) => {
      const py = python.timeline_n_100000[i]!;
      expect(p.t).toBe(py.t);
      expect(p.lifetime!).toBeCloseTo(py.lifetime, 4);
      if (py.recent === null) expect(p.recent).toBeNull();
      else expect(p.recent!).toBeCloseTo(py.recent, 4);
    });
  });
});
