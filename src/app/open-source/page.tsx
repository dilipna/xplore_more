import { Container, PageHeader, PrList, Section } from "@/components/lists";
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
  const newest = merged.filter((c) => c.auto);
  const topics = getTopics();
  // Group merged PRs by their first area, in the order topics.yaml lists them.
  const groups = topics
    .map((t) => ({ topic: t, items: merged.filter((c) => c.areas[0] === t.slug && !c.featured && !c.auto) }))
    .filter((g) => g.items.length);

  return (
    <Container section="/open-source">
      <PageHeader title="Open source">
        <p>
          Pull requests I&apos;ve opened in projects I don&apos;t maintain. Mostly bug fixes I found by measuring something
          and getting a number that didn&apos;t make sense.
        </p>
        <p>
          {stats.merged} merged in {plural(stats.mergedRepos, "repository", "repositories")}, {stats.open} in review.{" "}
          {compactNumber(stats.linesMerged)} lines changed in the merged ones, tests and data files included.
          {stats.firstMerged ? ` The first was merged in ${monthYear(stats.firstMerged)}.` : ""} Status, titles and sizes come
          from GitHub, last read on {shortDate(stats.asOf)}. The rows of + and − show each one&apos;s size, on a square-root scale.
        </p>
      </PageHeader>

      {featured.length ? (
        <Section id="featured" title="Highlights">
          <PrList prs={featured} />
        </Section>
      ) : null}

      {newest.length ? (
        <Section id="newest" title="Newest" aside={<p>Added from GitHub by itself; my notes on these are still to come.</p>}>
          <PrList prs={newest} />
        </Section>
      ) : null}

      {groups.map((g) => (
        <Section key={g.topic.slug} id={`area-${g.topic.slug}`} title={g.topic.label}>
          <PrList prs={g.items} />
        </Section>
      ))}

      {open.length ? (
        <Section id="in-review" title="In review" aside={<p>Not merged yet, and they may not be.</p>}>
          <PrList prs={open} />
        </Section>
      ) : null}
    </Container>
  );
}
