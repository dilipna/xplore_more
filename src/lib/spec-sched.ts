// A small model of the running-request loop in vLLM's V1 scheduler, with speculative decoding
// and a fixed KV block pool. It exists to make one decision visible: when a decode can't get
// blocks for its token *and* its drafts, do you evict another request, or drop the drafts?
//
// What it keeps from vLLM: paged blocks, running requests first, FCFS order, the last running
// request as the preemption victim, recompute on resume, and no admissions in a step that
// preempted. What it leaves out: chunked prefill, token budgets, async scheduling, prefix
// caching and every real time cost. It counts events; it does not predict tokens per second.

export type Policy = "evict" | "drop-drafts";

export type SimConfig = {
  blockSize: number;
  poolBlocks: number;
  requests: number;
  promptTokens: number;
  outputTokens: number;
  /** Draft tokens proposed per decode step. */
  k: number;
  /** Chance that a draft matches what the model would have written. */
  acceptance: number;
  policy: Policy;
};

type Req = {
  id: number;
  /** Prompt plus generated tokens known so far. */
  tokens: number;
  /** Tokens whose KV entries exist. */
  computed: number;
  blocks: number;
};

export type SimEvent =
  | { kind: "admit"; id: number; recompute: number }
  | { kind: "decode"; id: number; drafts: number; accepted: number }
  | { kind: "drop"; id: number }
  | { kind: "evict"; id: number; by: number; lost: number }
  | { kind: "finish"; id: number };

export type Frame = {
  step: number;
  /** Blocks held by each request after scheduling, in running order. */
  held: Array<{ id: number; blocks: number }>;
  waiting: number[];
  events: SimEvent[];
  preemptions: number;
  recomputed: number;
  finished: number;
};

export type SimResult = { frames: Frame[]; steps: number; preemptions: number; recomputed: number; completed: boolean };

/**
 * Whether the draft for output position `pos` of request `id` is accepted. It depends only on
 * the position, never on the policy: speculation changes how fast tokens appear, not which.
 */
function accepted(id: number, pos: number, rate: number): boolean {
  let h = (id * 374761393 + pos * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 < rate;
}

const blocksFor = (tokens: number, blockSize: number) => Math.ceil(tokens / blockSize);

/** One scheduling pass over the running list. Exported so a test can pin the PR's reproducer. */
export function scheduleRunning(
  running: Req[],
  free: number,
  k: number,
  blockSize: number,
  policy: Policy,
  maxTokens = Infinity,
): { scheduled: Map<number, number>; preempted: Req[]; dropped: number[]; free: number; events: SimEvent[] } {
  const scheduled = new Map<number, number>();
  const preempted: Req[] = [];
  const dropped: number[] = [];
  const events: SimEvent[] = [];
  for (let i = 0; i < running.length; i++) {
    const r = running[i]!;
    const required = r.tokens - r.computed;
    // Never speculate past the end of the request.
    let drafts = Math.max(0, Math.min(k, maxTokens - r.tokens - 1));
    for (;;) {
      const need = blocksFor(r.computed + required + drafts, blockSize) - r.blocks;
      if (need <= free) {
        if (need > 0) {
          r.blocks += need;
          free -= need;
        }
        scheduled.set(r.id, required + drafts);
        break;
      }
      if (policy === "drop-drafts" && drafts > 0) {
        drafts = 0;
        dropped.push(r.id);
        events.push({ kind: "drop", id: r.id });
        continue;
      }
      const victim = running.pop()!;
      events.push({ kind: "evict", id: victim.id, by: r.id, lost: victim.computed });
      free += victim.blocks;
      victim.blocks = 0;
      victim.computed = 0;
      preempted.push(victim);
      if (victim === r) break;
    }
  }
  return { scheduled, preempted, dropped, free, events };
}

export function simulate(cfg: SimConfig, maxSteps = 4000): SimResult {
  const target = cfg.promptTokens + cfg.outputTokens;
  let free = cfg.poolBlocks;
  let waiting: Req[] = Array.from({ length: cfg.requests }, (_, id) => ({ id, tokens: cfg.promptTokens, computed: 0, blocks: 0 }));
  let running: Req[] = [];
  const frames: Frame[] = [];
  let preemptions = 0;
  let recomputed = 0;
  let finished = 0;

  // A request that can't fit alone can never finish; report it instead of looping.
  if (blocksFor(target, cfg.blockSize) > cfg.poolBlocks) {
    return { frames, steps: 0, preemptions: 0, recomputed: 0, completed: false };
  }

  for (let step = 1; step <= maxSteps && finished < cfg.requests; step++) {
    const pass = scheduleRunning(running, free, cfg.k, cfg.blockSize, cfg.policy, target);
    free = pass.free;
    const events = pass.events;
    preemptions += pass.preempted.length;
    const justAdmitted = new Set<number>();

    if (pass.preempted.length) {
      // Each victim goes to the front of the queue, so the earliest request resumes first.
      for (const v of pass.preempted) waiting = [v, ...waiting];
    } else {
      while (waiting.length) {
        const w = waiting[0]!;
        const need = blocksFor(w.tokens, cfg.blockSize);
        if (need > free) break;
        waiting = waiting.slice(1);
        free -= need;
        w.blocks = need;
        // Anything past the bare prompt was computed before and thrown away.
        const again = w.tokens > cfg.promptTokens ? w.tokens : 0;
        recomputed += again;
        events.push({ kind: "admit", id: w.id, recompute: again });
        running.push(w);
        justAdmitted.add(w.id);
      }
    }

    // The forward pass.
    const held = running.map((r) => ({ id: r.id, blocks: r.blocks }));
    const still: Req[] = [];
    for (const r of running) {
      if (justAdmitted.has(r.id)) {
        r.computed = r.tokens;
        r.tokens += 1;
      } else {
        const drafts = pass.scheduled.get(r.id)! - (r.tokens - r.computed);
        let ok = 0;
        while (ok < drafts && accepted(r.id, r.tokens + ok, cfg.acceptance)) ok++;
        r.computed = r.tokens + ok;
        r.tokens = r.computed + 1;
        events.push({ kind: "decode", id: r.id, drafts, accepted: ok });
      }
      if (r.tokens >= target) {
        free += r.blocks;
        r.blocks = 0;
        finished++;
        events.push({ kind: "finish", id: r.id });
      } else still.push(r);
    }
    running = still;
    frames.push({ step, held, waiting: waiting.map((w) => w.id), events, preemptions, recomputed, finished });
  }
  return { frames, steps: frames.length, preemptions, recomputed, completed: finished === cfg.requests };
}

/** Every setting the simulator's controls allow, both policies, for an honest summary. */
export function toySweep() {
  let settings = 0, fewer = 0, same = 0, more = 0, evictA = 0, evictB = 0;
  for (const poolBlocks of [24, 28, 32, 36, 40, 44, 48])
    for (const requests of [4, 5, 6, 7, 8])
      for (const k of [1, 2, 3, 4, 5, 6])
        for (const acceptance of [0.2, 0.5, 0.8]) {
          const base = { blockSize: 16, poolBlocks, requests, promptTokens: 40, outputTokens: 120, k, acceptance };
          const a = simulate({ ...base, policy: "evict" });
          const b = simulate({ ...base, policy: "drop-drafts" });
          if (!a.completed || !b.completed || a.preemptions === 0) continue;
          settings++;
          evictA += a.preemptions;
          evictB += b.preemptions;
          if (b.preemptions < a.preemptions) fewer++;
          else if (b.preemptions === a.preemptions) same++;
          else more++;
        }
  return { settings, fewer, same, more, evictA, evictB };
}
