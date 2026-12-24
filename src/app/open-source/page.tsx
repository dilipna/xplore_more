import { Container, PageHeader, PrList } from "@/components/lists";
import { getTopics } from "@/lib/content";
import { compactNumber, monthYear, plural, shortDate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getContributions, ossStats } from "@/lib/oss";

export const metadata = pageMeta({
  title: "Open source",
  description: "Every pull request I've opened in projects I don't maintain, with status, size and date straight from GitHub.",
  path: "/open-source",
});

export default function OpenSourcePage() {
  const all = getContributions();
  const stats = ossStats();
  const merged = all.filter((c) => c.status === "merged");
  const open = all.filter((c) => c.status === "open");
  const featured = merged.filter((c) => c.featured);
  const topics = getTopics();
  // Group merged PRs by their first area, in the order topics.yaml lists them.
  const groups = topics
    .map((t) => ({ topic: t, items: merged.filter((c) => c.areas[0] === t.slug && !c.featured) }))
    .filter((g) => g.items.length);

  return (
    <Container>
      <PageHeader title="Open source">
        <p>
          Pull requests I&apos;ve opened in projects I don&apos;t maintain. Mostly bug fixes I found by measuring something
          and getting a number that didn&apos;t make sense.
        </p>
        <p>
          {stats.merged} merged in {plural(stats.mergedRepos, "repository", "repositories")}, {stats.open} in review.{" "}
          {compactNumber(stats.linesMerged)} lines changed in the merged ones, tests and data files included.
          {stats.firstMerged ? ` The first was merged in ${monthYear(stats.firstMerged)}.` : ""} Status, titles and sizes come
          from GitHub, last read on {shortDate(stats.asOf)}.
        </p>
      </PageHeader>

      {featured.length ? (
        <section aria-labelledby="featured">
          <h2 id="featured">Highlights</h2>
          <PrList prs={featured} />
        </section>
      ) : null}

      {groups.map((g) => (
        <section key={g.topic.slug} aria-labelledby={`area-${g.topic.slug}`}>
          <h2 id={`area-${g.topic.slug}`}>{g.topic.label}</h2>
          <PrList prs={g.items} />
        </section>
      ))}

      {open.length ? (
        <section aria-labelledby="in-review">
          <h2 id="in-review">In review</h2>
          <p>Open pull requests. Not merged yet, and they may not be.</p>
          <PrList prs={open} />
        </section>
      ) : null}
    </Container>
  );
}
