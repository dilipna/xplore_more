import { ActivityLegend, ActivityStrip } from "@/components/activity";
import { Container, PageHeader, Section } from "@/components/lists";
import { getActivity } from "@/lib/activity";
import { monthYear, plural, shortDate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Timeline",
  description: "Every post, note and merged pull request in date order, month by month.",
  path: "/timeline",
});

const KIND = { post: "Post", note: "Note", merged: "Merged" } as const;

export default function TimelinePage() {
  const rows = getActivity();
  const months = [...new Set(rows.map((r) => r.date.slice(0, 7)))];

  return (
    <Container section="/timeline">
      <PageHeader title="Timeline">
        <p>Everything here in date order: posts, notes, and pull requests on the day they were merged.</p>
      </PageHeader>
      <Section id="overview" title="At a glance" aside={<ActivityLegend />}>
        <ActivityStrip />
        <nav aria-label="Months" className="mt-5">
          <ul className="chips">
            {months.map((m) => (
              <li key={m}>
                <a href={`#${m}`}>{monthYear(m)}</a>
              </li>
            ))}
          </ul>
        </nav>
      </Section>
      {months.map((m) => {
        const items = rows.filter((r) => r.date.startsWith(m));
        return (
          <Section key={m} id={m} title={monthYear(m)} aside={<p>{plural(items.length, "entry", "entries")}</p>}>
            <ul className="log">
              {items.map((r) => (
                <li key={r.key}>
                  <span aria-hidden className={`dot kind-${r.kind}`} />
                  <time dateTime={r.date}>{shortDate(r.date).replace(/, \d{4}$/, "")}</time>
                  <span>
                    <a href={r.url}>{r.title}</a>{" "}
                    <span className="facts-inline">
                      {KIND[r.kind]}
                      {r.repo ? ` in ${r.repo}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
    </Container>
  );
}
