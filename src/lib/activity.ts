// Everything with a date on it: posts, notes, and pull requests on the day they were merged.

import { getNotes, getPosts } from "./content";
import { getContributions } from "./oss";

export type ActivityKind = "merged" | "post" | "note";

export type Activity = { key: string; date: string; kind: ActivityKind; title: string; url: string; repo?: string };

/** Newest first. The sort is stable: posts, then notes, then PRs within a day. */
export function getActivity(): Activity[] {
  return [
    ...getPosts().map((p) => ({ key: p.url, date: p.date, kind: "post" as const, title: p.title, url: p.url })),
    ...getNotes().map((n) => ({ key: n.url, date: n.date, kind: "note" as const, title: n.title, url: n.url })),
    ...getContributions()
      .filter((c) => c.status === "merged")
      .map((c) => ({ key: c.key, date: c.date, kind: "merged" as const, title: c.title, url: `/open-source#${c.anchor}`, repo: c.repo })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

/** Whole days since the epoch for a YYYY-MM-DD string, independent of the local timezone. */
export const dayNumber = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;

/** Lays items out as one dot each: a column per day, stacked upwards by kind. Keeps the last `maxDays` days. */
export function activityLayout(items: Activity[], maxDays = 90) {
  if (!items.length) return null;
  const days = items.map((a) => dayNumber(a.date));
  const last = Math.max(...days);
  const first = Math.max(Math.min(...days), last - maxDays + 1);
  const order: ActivityKind[] = ["merged", "post", "note"];
  const height = new Map<number, number>();
  const dots = order
    .flatMap((k) => items.filter((a) => a.kind === k))
    .filter((a) => dayNumber(a.date) >= first)
    .map((a) => {
      const col = dayNumber(a.date) - first;
      const level = height.get(col) ?? 0;
      height.set(col, level + 1);
      return { ...a, col, level };
    });
  const count = last - first + 1;
  // Label each month at its first visible day; drop a label the next one would overlap.
  const months: Array<{ month: string; at: number }> = [];
  for (let d = first; d <= last; d++) {
    const iso = new Date(d * 86_400_000).toISOString().slice(0, 10);
    if (d === first || iso.endsWith("-01")) months.push({ month: iso.slice(0, 7), at: (d - first) / count });
  }
  return { dots, days: count, levels: Math.max(...height.values()), months: months.filter((m, i) => (months[i + 1]?.at ?? 1) - m.at > 0.1) };
}
