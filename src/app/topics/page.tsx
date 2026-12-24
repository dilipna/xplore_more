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
      <ul className="entries">
        {rows.map((t) => {
          const reading = resourcesFor(t.slug).length;
          return (
            <li key={t.slug}>
              <a href={`/topics/${t.slug}`}>{t.label}</a>
              <br />
              <small>
                {[
                  t.writing ? plural(t.writing, "post or note", "posts and notes") : null,
                  t.prs ? plural(t.prs, "pull request") : null,
                  reading ? plural(reading, "resource") : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </small>
              <br />
              {t.description}
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
