import type { ActivityKind } from "@/lib/activity";
import { activityLayout, getActivity } from "@/lib/activity";
import { monthYear, plural, shortDate } from "@/lib/format";

const KINDS: Array<[ActivityKind, string, string]> = [
  ["merged", "merged pull request", "merged pull requests"],
  ["post", "post", "posts"],
  ["note", "note", "notes"],
];

/** What each colour of dot is, as a sentence. */
export function ActivityLegend() {
  const all = getActivity();
  return (
    <p>
      One dot for each, on the day it went out:{" "}
      {KINDS.map(([kind, one, many], i) => (
        <span key={kind}>
          {i ? (i === KINDS.length - 1 ? " and " : ", ") : ""}
          <b style={{ color: `var(--c-${kind})` }}>{plural(all.filter((a) => a.kind === kind).length, one, many)}</b>
        </span>
      ))}
      .
    </p>
  );
}

const PITCH = 12;

/** One dot per post, note and merged PR, by day. Static SVG; the timeline page is its table view. */
export function ActivityStrip() {
  const layout = activityLayout(getActivity());
  if (!layout) return null;
  const { dots, days, levels, months } = layout;
  const w = days * PITCH;
  const h = levels * PITCH + 4;
  return (
    <div className="activity">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${plural(dots.length, "dated item")} over ${days} days, one dot each. The timeline page lists them all.`}>
        {dots.map((d) => (
          <circle key={d.key} className={`kind-${d.kind}`} cx={(d.col + 0.5) * PITCH} cy={h - 2 - (d.level + 0.5) * PITCH} r={5.4}>
            <title>{`${shortDate(d.date)}: ${d.title}`}</title>
          </circle>
        ))}
      </svg>
      <div className="months" aria-hidden>
        {months.map((m) => (
          <span key={m.month} style={{ left: `${(m.at * 100).toFixed(2)}%` }}>
            {monthYear(m.month).split(" ")[0]}
          </span>
        ))}
      </div>
    </div>
  );
}
