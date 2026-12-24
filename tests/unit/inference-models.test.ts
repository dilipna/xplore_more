import { describe, expect, it } from "vitest";
import { GIB, kvBytesPerToken, kvTokens, planMemory, requestBlocks, type ModelShape } from "@/lib/kv-cache";
import { blocksOf, reuse } from "@/lib/prefix-blocks";
import { loadSource, numberAt } from "@/lib/receipts";
import { scheduleRunning, simulate, type SimConfig } from "@/lib/spec-sched";

const models = loadSource("models/configs").json as ModelShape[];
const qwen25 = models.find((m) => m.id === "Qwen/Qwen2.5-0.5B-Instruct")!;

describe("KV cache arithmetic against a real vLLM server", () => {
  it("gives vLLM's own token count from the memory it logged", () => {
    const gib = numberAt("furnace/kv-log-a", "/available_gib").value;
    expect(kvTokens(gib * GIB, kvBytesPerToken(qwen25))).toBe(numberAt("furnace/kv-log-a", "/kv_tokens").value);
  });

  it("agrees with the second server within the log's rounding (two decimals of a GiB)", () => {
    const gib = numberAt("furnace/kv-log-b", "/available_gib").value;
    const per = kvBytesPerToken(qwen25);
    const logged = numberAt("furnace/kv-log-b", "/kv_tokens").value;
    expect(logged).toBeGreaterThanOrEqual(kvTokens((gib - 0.005) * GIB, per));
    expect(logged).toBeLessThanOrEqual(kvTokens((gib + 0.005) * GIB, per));
  });

  it.each([1, 4, 16])("predicts the measured cache occupancy at %i concurrent requests", (c) => {
    // 545 prompt tokens (the recorded median) and 32 output tokens per request.
    const pool = numberAt("furnace/kv-log-b", "/kv_tokens").value;
    const pct = (100 * c * requestBlocks(545, 32) * 16) / pool;
    expect(pct).toBeCloseTo(numberAt("furnace/kv-occupancy", `/c${c}_kv_max_pct`).value, 2);
  });

  it("never reports a negative cache when the weights don't fit", () => {
    const p = planMemory(qwen25, { gpuGiB: 0.5, utilization: 0.9, overheadGiB: 1, weightBytes: 2, kvBytes: 2, prompt: 100, output: 10 });
    expect(p.tokens).toBe(0);
    expect(p.concurrent).toBe(0);
  });
});

describe("prefix-cache blocks against the measured hit rates", () => {
  const shared = { kind: "shared" as const, tokens: 1508, label: "runbook" };
  const meta = { kind: "unique" as const, tokens: 67, label: "metadata" };
  const question = { kind: "unique" as const, tokens: 25, label: "question" };
  const measured = (c: string) => numberAt("furnace/prefix-results", `/${c}/cache_rate`).value;

  it("metadata first reuses nothing", () => {
    expect(reuse([meta, shared, question]).hit).toBe(0);
    expect(measured("C")).toBe(0);
  });
  it("metadata last reuses 94 blocks, 1,504 tokens", () => {
    const r = reuse([shared, meta, question]);
    expect(r.hit).toBe(1504);
    expect(r.rate).toBeCloseTo(measured("D"), 3);
  });
  it("no metadata matches too", () => {
    expect(reuse([shared, question]).rate).toBeCloseTo(measured("A"), 3);
  });
  it("splits every token into exactly one block", () => {
    const blocks = blocksOf([meta, shared, question]);
    expect(blocks.flatMap((b) => b.parts).reduce((n, p) => n + p.tokens, 0)).toBe(1600);
  });
});

describe("scheduler model", () => {
  // The reproducer in vllm-project/vllm#63079: two requests exactly fill the pool. a's next token
  // fits in its last block but its 4 drafts don't; b fits token and drafts.
  const pair = () => [
    { id: 0, tokens: 32, computed: 31, blocks: 2 },
    { id: 1, tokens: 20, computed: 19, blocks: 2 },
  ];

  it("evicts b for a's drafts under the current policy", () => {
    const r = scheduleRunning(pair(), 0, 4, 16, "evict");
    expect(Object.fromEntries(r.scheduled)).toEqual({ 0: 5 });
    expect(r.preempted.map((p) => p.id)).toEqual([1]);
  });
  it("schedules {a: 1, b: 5} when drafts are dropped instead", () => {
    const r = scheduleRunning(pair(), 0, 4, 16, "drop-drafts");
    expect(Object.fromEntries(r.scheduled)).toEqual({ 0: 1, 1: 5 });
    expect(r.preempted).toEqual([]);
  });

  const base: Omit<SimConfig, "policy"> = { blockSize: 16, poolBlocks: 32, requests: 6, promptTokens: 40, outputTokens: 120, k: 4, acceptance: 0.5 };
  it("never holds more blocks than the pool, and finishes every request", () => {
    for (const policy of ["evict", "drop-drafts"] as const) {
      const r = simulate({ ...base, policy });
      expect(r.completed).toBe(true);
      for (const f of r.frames) expect(f.held.reduce((n, h) => n + h.blocks, 0)).toBeLessThanOrEqual(base.poolBlocks);
    }
  });
  it("is identical under both policies when there are no drafts to drop", () => {
    const a = simulate({ ...base, k: 0, policy: "evict" });
    const b = simulate({ ...base, k: 0, policy: "drop-drafts" });
    expect(b).toEqual(a);
  });
  it("reports a request that can never fit instead of looping", () => {
    expect(simulate({ ...base, poolBlocks: 4, policy: "evict" }).completed).toBe(false);
  });
});
