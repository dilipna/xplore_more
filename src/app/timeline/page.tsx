import type { ReactNode } from "react";
import { Container, PageHeader } from "@/components/lists";
import { getNotes, getPosts } from "@/lib/content";
import { monthYear, shortDate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getContributions } from "@/lib/oss";

export const metadata = pageMeta({
  title: "Timeline",
  description: "Every post, note and merged pull request in date order, month by month.",
  path: "/timeline",
});

type Row = { key: string; date: string; kind: string; body: ReactNode };

export default function TimelinePage() {
  const rows: Row[] = [
    ...getPosts().map((p) => ({ key: p.url, date: p.date, kind: "Post", body: <a href={p.url}>{p.title}</a> })),
    ...getNotes().map((n) => ({ key: n.url, date: n.date, kind: "Note", body: <a href={n.url}>{n.title}</a> })),
    ...getContributions()
      .filter((c) => c.status === "merged")
      .map((c) => ({
        key: c.key,
        date: c.date,
        kind: "Merged",
        body: (
          <>
            <a href={`/open-source#${c.anchor}`}>{c.title}</a> ({c.repo})
          </>
        ),
      })),
  ].sort((a, b) => b.date.localeCompare(a.date)); // stable: posts, then notes, then PRs within a day
  const months = [...new Set(rows.map((r) => r.date.slice(0, 7)))];

  return (
    <Container>
      <PageHeader title="Timeline">
        <p>Everything here in date order: posts, notes, and pull requests on the day they were merged.</p>
        <p>
          Jump to{" "}
          {months.map((m, i) => (
            <span key={m}>
              {i ? ", " : ""}
              <a href={`#${m}`}>{monthYear(m)}</a>
            </span>
          ))}
          .
        </p>
      </PageHeader>
      {months.map((m) => (
        <section key={m} aria-labelledby={m}>
          <h2 id={m}>{monthYear(m)}</h2>
          <ul>
            {rows
              .filter((r) => r.date.startsWith(m))
              .map((r) => (
                <li key={r.key}>
                  <time dateTime={r.date}>{shortDate(r.date).replace(/, \d{4}$/, "")}</time>. {r.kind}: {r.body}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Container>
  );
}
