import { Container, PageHeader } from "@/components/lists";
import { getTopics, tagCounts } from "@/lib/content";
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
  const counts = tagCounts();
  const prs = getContributions();
  const rows = getTopics()
    .map((t) => ({ ...t, writing: counts.get(t.slug) ?? 0, prs: prs.filter((c) => c.areas.includes(t.slug)).length }))
    .filter((t) => t.writing + t.prs > 0);
  return (
    <Container>
      <PageHeader title="Topics">
        <p>Each topic page collects everything I have on it: posts, notes, pull requests and things to read.</p>
      </PageHeader>
      <ul className="cards">
        {rows.map((t) => {
          const reading = resourcesFor(t.slug).length;
          return (
            <li key={t.slug}>
              <a href={`/topics/${t.slug}`} className="title">
                {t.label}
              </a>
              <p className="about">{t.description}</p>
              <p className="facts">
                {t.writing ? <span>{plural(t.writing, "post or note", "posts and notes")}</span> : null}
                {t.prs ? <span>{plural(t.prs, "pull request")}</span> : null}
                {reading ? <span>{plural(reading, "resource")}</span> : null}
              </p>
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
