import Link from "next/link";
import { Container, PageHeader, PrRow } from "@/components/lists";
import { getPost, getTopics } from "@/lib/content";
import { compactNumber, shortDate, shortMonthYear } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getContributions, ossStats, type Contribution } from "@/lib/oss";

export const metadata = pageMeta({
  title: "Open source",
  description: "Every pull request I've opened in projects I don't maintain, with status, size and date straight from GitHub.",
  path: "/open-source",
});

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="px-1 py-4 sm:px-2">
      <p className="font-sans text-[1.7rem] font-semibold leading-none text-ink">{value}</p>
      <p className="mt-1.5 font-sans text-[0.78rem] leading-snug text-muted">{label}</p>
    </div>
  );
}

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
          and getting a number that didn&apos;t make sense. Status, titles and sizes come from GitHub and refresh on every
          deploy.
        </p>
      </PageHeader>

      <div className="grid grid-cols-2 divide-line border-y border-line sm:grid-cols-4 sm:divide-x">
        <Stat value={stats.merged} label="merged" />
        <Stat value={stats.mergedRepos} label="repositories" />
        <Stat value={stats.open} label="in review" />
        <Stat value={compactNumber(stats.linesMerged)} label="lines changed in merged PRs" />
      </div>
      <p className="mt-2 font-sans text-[0.75rem] text-faint">
        {stats.firstMerged ? `First merged ${shortMonthYear(stats.firstMerged)}. ` : ""}Snapshot from GitHub, {shortDate(stats.asOf)}.
        Line counts include tests and data files.
      </p>

      {featured.length ? (
        <section aria-labelledby="featured" className="mt-12">
          <h2 id="featured" className="eyebrow border-b border-line pb-2">
            Written up
          </h2>
          <div className="divide-y divide-line">
            {featured.map((c) => (
              <Featured key={c.key} c={c} />
            ))}
          </div>
        </section>
      ) : null}

      {groups.map((g) => (
        <section key={g.topic.slug} aria-labelledby={`area-${g.topic.slug}`} className="mt-12">
          <div className="flex items-baseline justify-between border-b border-line pb-2">
            <h2 id={`area-${g.topic.slug}`} className="eyebrow">
              {g.topic.label}
            </h2>
            <Link href={`/topics/${g.topic.slug}`} className="font-sans text-[0.75rem] text-muted hover:text-ink">
              topic →
            </Link>
          </div>
          <div className="divide-y divide-line">
            {g.items.map((c) => (
              <PrRow key={c.key} c={c} />
            ))}
          </div>
        </section>
      ))}

      {open.length ? (
        <section aria-labelledby="in-review" className="mt-12">
          <h2 id="in-review" className="eyebrow border-b border-line pb-2">
            In review
          </h2>
          <p className="mt-3 font-sans text-[0.82rem] text-muted">Open pull requests. Not merged yet, and they may not be.</p>
          <div className="divide-y divide-line">
            {open.map((c) => (
              <PrRow key={c.key} c={c} />
            ))}
          </div>
        </section>
      ) : null}
    </Container>
  );
}

function Featured({ c }: { c: Contribution }) {
  const post = c.writeup ? getPost(c.writeup) : undefined;
  return (
    <div>
      <PrRow c={c} />
      {post ? (
        <p className="-mt-2 pb-4 font-serif text-[0.98rem] text-muted">
          The write-up:{" "}
          <Link href={post.url} className="link">
            {post.title}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
