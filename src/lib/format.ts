// Dates in content are plain YYYY-MM-DD strings. Format them by splitting, never through
// `new Date(...)` in local time, so a build machine's timezone can't shift a day.

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parts(iso: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(iso);
  if (!m) throw new Error(`not an ISO date: ${iso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? "1")];
}

/** "December 10, 2026" */
export function longDate(iso: string): string {
  const [y, mo, d] = parts(iso);
  return `${MONTHS[mo - 1]} ${d}, ${y}`;
}

/** "Dec 10, 2026" */
export function shortDate(iso: string): string {
  const [y, mo, d] = parts(iso);
  return `${MONTHS[mo - 1]!.slice(0, 3)} ${d}, ${y}`;
}

/** "December 2026" from "2026-12" or "2026-12-10" */
export function monthYear(iso: string): string {
  const [y, mo] = parts(iso);
  return `${MONTHS[mo - 1]} ${y}`;
}

/** "Oct 2026" */
export function shortMonthYear(iso: string): string {
  const [y, mo] = parts(iso);
  return `${MONTHS[mo - 1]!.slice(0, 3)} ${y}`;
}

export function year(iso: string): number {
  return parts(iso)[0];
}

/** RFC 822 date for RSS, at noon UTC so no reader shows the previous day. */
export function rfc822(iso: string): string {
  const [y, mo, d] = parts(iso);
  return new Date(Date.UTC(y, mo - 1, d, 12)).toUTCString();
}

/** RFC 3339 timestamp at noon UTC. */
export function rfc3339(iso: string): string {
  const [y, mo, d] = parts(iso);
  return new Date(Date.UTC(y, mo - 1, d, 12)).toISOString();
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export function compactNumber(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
