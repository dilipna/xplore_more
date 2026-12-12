import { Container, EmptyState, PageHeader, PostItem } from "@/components/lists";
import { getPosts } from "@/lib/content";
import { year } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Writing",
  description: "Long-form posts on retrieval, LLM serving, benchmarking and evaluation, with the data behind every number.",
  path: "/blog",
});

export default function BlogIndex() {
  const posts = getPosts();
  const years = [...new Set(posts.map((p) => year(p.date)))];
  return (
    <Container>
      <PageHeader title="Writing">
        <p>
          Long-form posts on what I built and measured. Dotted-underlined numbers link to the exact line of data they were
          read from.
        </p>
      </PageHeader>
      {posts.length === 0 ? <EmptyState>The first posts are being written.</EmptyState> : null}
      {years.map((y) => (
        <section key={y} aria-labelledby={`y-${y}`} className="mb-10">
          <h2 id={`y-${y}`} className="eyebrow border-b border-line pb-2">
            {y}
          </h2>
          <div className="divide-y divide-line">
            {posts
              .filter((p) => year(p.date) === y)
              .map((p) => (
                <PostItem key={p.slug} post={p} dateStyle="day" />
              ))}
          </div>
        </section>
      ))}
    </Container>
  );
}
