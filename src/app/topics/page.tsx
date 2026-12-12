import Link from "next/link";
import { Container, PageHeader } from "@/components/lists";
import { getTopics, tagCounts } from "@/lib/content";
import { plural } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getContributions } from "@/lib/oss";

export const metadata = pageMeta({
  title: "Topics",
  description: "Posts, notes and pull requests, grouped by topic.",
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
        <p>One set of tags for posts, notes and pull requests, so each topic page shows everything I&apos;ve done on it.</p>
      </PageHeader>
      <ul className="divide-y divide-line border-t border-line">
        {rows.map((t) => (
          <li key={t.slug} className="card py-4">
            <h2 className="font-serif text-[1.15rem] font-semibold text-ink">
              <Link href={`/topics/${t.slug}`} className="card-anchor hover:text-accent" data-nav-item>
                {t.label}
              </Link>
            </h2>
            <p className="mt-0.5 font-serif text-[0.98rem] text-muted">{t.description}</p>
            <p className="mt-1 font-sans text-[0.75rem] text-faint">
              {[t.writing ? plural(t.writing, "post or note", "posts and notes") : null, t.prs ? plural(t.prs, "pull request") : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </li>
        ))}
      </ul>
    </Container>
  );
}
