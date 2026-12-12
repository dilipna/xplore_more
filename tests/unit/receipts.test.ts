import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatNumber, listSets, numberAt, parsePointer, pointerLine, readManifest, receipt, resolvePointer } from "@/lib/receipts";

const DATA = path.join(process.cwd(), "content", "data");
const sha = (p: string) => createHash("sha256").update(fs.readFileSync(p)).digest("hex");

describe("vendored data matches its manifest", () => {
  for (const set of listSets()) {
    const m = readManifest(set);
    for (const [key, f] of Object.entries(m.files)) {
      it(`${set}/${key} is byte-identical to what was vendored`, () => {
        expect(sha(path.join(DATA, set, f.file))).toBe(f.sha256);
        if (!f.derived) expect(f.sha256).toBe(f.source_sha256);
        if (f.source_file) expect(sha(path.join(DATA, set, f.source_file))).toBe(f.source_sha256);
      });
    }
  }
});

describe("JSON Pointer", () => {
  it("unescapes ~1 and ~0", () => {
    expect(parsePointer("/a~1b/c~0d")).toEqual(["a/b", "c~d"]);
  });

  it("resolves keys with dots and spaces, and array indexes", () => {
    const doc = { "0.80": { ci95: [0.1, 0.5] }, "prior (no fitting)": 3 };
    expect(resolvePointer(doc, "/0.80/ci95/1")).toBe(0.5);
    expect(resolvePointer(doc, "/prior (no fitting)")).toBe(3);
    expect(resolvePointer(doc, "/0.80/ci95/01")).toBeUndefined();
    expect(resolvePointer(doc, "/missing")).toBeUndefined();
  });

  it("finds the line a value starts on", () => {
    const text = '{\n  "a": 1,\n  "b": {\n    "c": [\n      10,\n      20\n    ]\n  }\n}';
    expect(pointerLine(text, "/a")).toBe(2);
    expect(pointerLine(text, "/b/c/1")).toBe(6);
    expect(pointerLine(text, "/nope")).toBeNull();
  });

  it("links a real number to the right line of its source file", () => {
    const r = receipt("xploremore/search", "/queries");
    const line = Number(/#L(\d+)$/.exec(r.url)?.[1]);
    const text = fs.readFileSync(path.join(DATA, "xploremore", "search.json"), "utf8").split("\n");
    expect(text[line - 1]).toMatch(/"queries":\s*62/);
    expect(r.url).toMatch(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[0-9a-f]{40}\/evals\/search\/results_v1\.json#L\d+$/);
  });

  it("links a parsed table value to its markdown row", () => {
    const r = receipt("wire-audit/stall", "/GuideLLM/metrics/itl p99 (ms)/reported");
    const line = Number(/#L(\d+)$/.exec(r.url)?.[1]);
    const md = fs.readFileSync(path.join(DATA, "wire-audit", "stall.source.md"), "utf8").split("\n");
    expect(md[line - 1]).toMatch(/^\| itl p99 \(ms\) \|/);
  });

  it("fails loudly on a path the data doesn't hold", () => {
    expect(() => numberAt("xploremore/search", "/summary/hybrid/ndcg@11/mean")).toThrow(/nothing at JSON Pointer/);
    expect(() => numberAt("xploremore/nope", "/x")).toThrow(/no "nope"/);
    expect(() => numberAt("xploremore/search", "/lexical_zero_hit_queries")).toThrow(/not a finite number/);
  });
});

describe("number formatting", () => {
  it.each([
    [0.80492, {}, "0.805"],
    [0.12298, { signed: true }, "+0.123"],
    [-0.0369, { signed: true }, "−0.037"],
    [0.9139, { percent: true, digits: 0 }, "91%"],
    [18.1, { digits: 1, signed: true, suffix: "%" }, "+18.1%"],
    [605, { unit: "s" }, "605 s"],
    [3531, {}, "3,531"],
    [-0.0001, { digits: 3, signed: true }, "0.000"],
  ] as const)("formats %s with %o as %s", (v, f, out) => {
    expect(formatNumber(v, f)).toBe(out);
  });
});
