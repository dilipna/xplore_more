import { notFound } from "next/navigation";
import { Container, NoteList, PageHeader, PostList, PrList, ResourceList } from "@/components/lists";
import { getNotes, getPosts, getTopics } from "@/lib/content";
import { pageMeta } from "@/lib/meta";
import { getContributions } from "@/lib/oss";
import { resourcesFor } from "@/lib/resources";

type Props = { params: Promise<{ tag: string }> };

export const dynamicParams = false;

function topicContent(slug: string) {
  return {
    posts: getPosts().filter((p) => p.tags.includes(slug)),
    notes: getNotes().filter((n) => n.tags.includes(slug)),
    prs: getContributions().filter((c) => c.areas.includes(slug)),
  };
}

export function generateStaticParams() {
  return getTopics()
    .filter((t) => {
      const c = topicContent(t.slug);
      return c.posts.length + c.notes.length + c.prs.length > 0;
    })
    .map((t) => ({ tag: t.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { tag } = await params;
  const topic = getTopics().find((t) => t.slug === tag);
  if (!topic) return {};
  return pageMeta({ title: topic.label, description: topic.description, path: `/topics/${topic.slug}` });
}

export default async function TopicPage({ params }: Props) {
  const { tag } = await params;
  const topic = getTopics().find((t) => t.slug === tag);
  if (!topic) notFound();
  const { posts, notes, prs } = topicContent(tag);
  const reading = resourcesFor(tag);
  return (
    <Container>
      <PageHeader title={topic.label}>
        <p>
          {topic.description} <a href="/topics">All topics</a>
        </p>
      </PageHeader>
      {posts.length ? (
        <section aria-labelledby="t-posts">
          <h2 id="t-posts">Writing</h2>
          <PostList posts={posts} />
        </section>
      ) : null}
      {notes.length ? (
        <section aria-labelledby="t-notes">
          <h2 id="t-notes">Notes</h2>
          <NoteList notes={notes} />
        </section>
      ) : null}
      {prs.length ? (
        <section aria-labelledby="t-prs">
          <h2 id="t-prs">Pull requests</h2>
          <PrList prs={prs} />
        </section>
      ) : null}
      {reading.length ? (
        <section aria-labelledby="t-reading">
          <h2 id="t-reading">Reading</h2>
          <ResourceList items={reading} />
        </section>
      ) : null}
    </Container>
  );
}
