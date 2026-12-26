import { Container, PageHeader, type Hue } from "@/components/lists";
import { getNotes, getPosts, getTopics } from "@/lib/content";
import { plural } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getContributions } from "@/lib/oss";
import { resourcesFor } from "@/lib/resources";

export const metadata = pageMeta({
  title: "Topics",
  description: "Posts, notes, pull requests and reading, grouped by topic.",
  path: "/topics",
});

export default function TopicsIndex() {
  const rows = getTopics()
    .map((t) => {
      const counts: Array<[Hue, number, string, string]> = [
        ["post", getPosts().filter((p) => p.tags.includes(t.slug)).length, "post", "posts"],
        ["note", getNotes().filter((n) => n.tags.includes(t.slug)).length, "note", "notes"],
        ["merged", getContributions().filter((c) => c.areas.includes(t.slug)).length, "pull request", "pull requests"],
        ["reading", resourcesFor(t.slug).length, "resource", "resources"],
      ];
      return { ...t, counts };
    })
    // A page exists only for topics I've written or shipped something on.
    .filter((t) => t.counts.slice(0, 3).some(([, n]) => n > 0));
  return (
    <Container>
      <PageHeader title="Topics">
        <p>
          Each topic page collects everything I have on it, one dot each: <b style={{ color: "var(--c-post)" }}>posts</b>,{" "}
          <b style={{ color: "var(--c-note)" }}>notes</b>, <b style={{ color: "var(--c-merged)" }}>pull requests</b> and{" "}
          <b style={{ color: "var(--c-reading)" }}>things to read</b>.
        </p>
      </PageHeader>
      <ul className="entries">
        {rows.map((t) => (
          <li key={t.slug}>
            <a href={`/topics/${t.slug}`} className="title">
              {t.label}
            </a>
            <span className="tally" aria-hidden>
              {t.counts.map(([hue, n]) => (
                <span key={hue} style={{ color: `var(--c-${hue})` }}>
                  {"●".repeat(n)}
                </span>
              ))}
            </span>
            <p className="facts">
              {t.counts.map(([hue, n, one, many]) => (n ? <span key={hue}>{plural(n, one, many)}</span> : null))}
            </p>
            <p className="about">{t.description}</p>
          </li>
        ))}
      </ul>
    </Container>
  );
}
