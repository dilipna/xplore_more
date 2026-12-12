// Port of aibrix-routing/model/lag_model.py from llm-serving-case-studies (stdlib Python).
// It replays the merged AIBrix rules (pkg/cache/recent_mean.go, utils.go) on a synthetic
// arrival stream. It is a model, not a cluster measurement.
//
// tests/unit/lag-model.test.ts checks this port against the Python output (lag_model.json):
// the lag table, the scrape-interval table and every point of the n=100,000 timeline.

export const RATE = 50; // requests per second
export const FAST = 0.05;
export const SLOW = 2.0;
export const OTHER = 0.5;
export const SCRAPE = 5; // scrape cadence assumed by the PR table
export const SNAPSHOT = 5; // snapshot throttle, independent of the scrape cadence
export const TARGET = 60;
export const MAX_AGE = 180;
export const MAX_COUNT = 36;
export const MIN_ELAPSED = 10;
export const MIN_SAMPLES = 5;

const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** (sum, count) of p1's queue-time histogram at time t (slowdown at t = 0). */
export function cumulative(t: number, nBefore: number, young: boolean): [number, number] {
  if (t <= 0) {
    let count = nBefore + RATE * t;
    if (young) count = Math.max(count, 0);
    return [FAST * count, count];
  }
  const slow = RATE * t;
  return [FAST * nBefore + SLOW * slow, nBefore + slow];
}

export type Tick = { t: number; lifetime: number | null; recent: number | null; used: number | null };

/** One entry per scrape: lifetime mean, recent (1-minute) mean if defined, and the score used. */
export function* run(
  nBefore: number,
  horizon: number,
  historyStart = -MAX_AGE - SNAPSHOT,
  young = false,
  scrape = SCRAPE,
): Generator<Tick> {
  let history: Array<[number, number, number]> = [];
  for (let i = 0; ; i++) {
    const t = round6(historyStart + i * scrape);
    if (t > horizon) return;
    const [s, c] = cumulative(t, nBefore, young);
    if (history.length === 0 || t - history[history.length - 1]![0] >= SNAPSHOT - 1e-9) history.push([t, s, c]);
    history = history.filter((h) => h[0] > t - MAX_AGE).slice(-MAX_COUNT);
    let recent: number | null = null;
    if (history.length >= 2) {
      const candidates = history.slice(0, -1);
      let base = candidates[0]!;
      for (const h of candidates) {
        if (Math.abs(h[0] - (t - TARGET)) < Math.abs(base[0] - (t - TARGET))) base = h;
      }
      const ds = s - base[1];
      const dc = c - base[2];
      if (t - base[0] >= MIN_ELAPSED && dc >= MIN_SAMPLES) recent = ds / dc;
    }
    const lifetime = c > 0 ? s / c : null;
    if (t > 0 || (lifetime !== null && t > -TARGET)) {
      yield { t, lifetime, recent, used: recent ?? lifetime };
    }
  }
}

/** Seconds after the slowdown until p1 scores worse than p2 (0.5 s). */
export function lag(nBefore: number, useRecent: boolean, scrape = SCRAPE): number | null {
  const start = round6(-MAX_AGE - SNAPSHOT);
  for (const { t, lifetime, used } of run(nBefore, 0.01 * nBefore + 120, start, false, scrape)) {
    if (t <= 0) continue;
    const score = useRecent ? used : lifetime;
    if (score !== null && score > OTHER) return t;
  }
  return null;
}

/** Recent-mean lag when the gateway has only seen p1 since its first request. */
export function youngPod(nBefore: number): number | null {
  for (const { t, used } of run(nBefore, 600, -nBefore / RATE, true)) {
    if (t > 0 && used !== null && used > OTHER) return t;
  }
  return null;
}

export type LagRow = { n: number; lifetime: number | null; recent: number | null };

/** Lag for each n at one scrape cadence, for the simulator's chart. */
export function lagCurve(ns: number[], scrape = SCRAPE): LagRow[] {
  return ns.map((n) => ({ n, lifetime: lag(n, false, scrape), recent: lag(n, true, scrape) }));
}

/** Log-spaced request counts, 1-2-5 per decade, from 1,000 to 1,000,000. */
export const N_STEPS = [1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000];
