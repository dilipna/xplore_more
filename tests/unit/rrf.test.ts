import { describe, expect, it } from "vitest";
import fixture from "../fixtures/rrf.json";
import { DEFAULT_K, fuse, rrf } from "@/lib/rrf";

describe("rrf (port of fusion.py)", () => {
  it("uses the same default k as the Python original", () => {
    expect(DEFAULT_K).toBe(fixture.default_k);
  });

  it.each(fixture.cases.map((c, i) => [i, c] as const))("matches Python on case %i", (_, c) => {
    const got = [...rrf(c.rankings, c.k).entries()];
    // same ids, same insertion order, same floats
    expect(got.map(([id]) => id)).toEqual(c.scores.map(([id]) => id));
    got.forEach(([, score], j) => expect(score).toBeCloseTo(c.scores[j]![1] as number, 15));
  });

  it("skips a duplicate within one list but still advances the rank", () => {
    const s = rrf([["a", "a", "b"]], 60);
    expect(s.get("a")).toBeCloseTo(1 / 61, 15);
    expect(s.get("b")).toBeCloseTo(1 / 63, 15);
  });

  it("fuse() sorts by score, then id, and reports each list's contribution", () => {
    const out = fuse([["x", "y"], ["y", "x"]], 60);
    expect(out.map((f) => f.id)).toEqual(["x", "y"]); // tie broken by id
    expect(out[0]!.contributions).toEqual([
      { list: 0, rank: 1, score: 1 / 61 },
      { list: 1, rank: 2, score: 1 / 62 },
    ]);
  });
});
