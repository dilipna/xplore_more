import { Container, PageHeader, PostList, Section, TopicSide } from "@/components/lists";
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
    <Container section="/blog">
      <PageHeader title="Writing">
        <p>
          Long-form posts on what I built and measured. Numbers with a dotted underline link to the exact line of data they
          were read from, and the strip above each post is drawn from the same data.
        </p>
      </PageHeader>
      {posts.length === 0 ? <p>The first posts are being written.</p> : null}
      <div className="with-side">
        <div>
          {years.map((y) => (
            <Section key={y} id={`y-${y}`} title={String(y)}>
              <PostList posts={posts.filter((p) => year(p.date) === y)} drawings />
            </Section>
          ))}
        </div>
        <TopicSide items={posts} />
      </div>
    </Container>
  );
}
