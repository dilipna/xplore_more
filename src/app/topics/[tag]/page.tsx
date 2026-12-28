import { notFound } from "next/navigation";
import { Container, NoteList, PageHeader, PostList, PrList, ResourceList, Section } from "@/components/lists";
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
      <PageHeader title={topic.label} trail={[{ href: "/topics", label: "Topics" }]}>
        <p>
          {topic.description} <a href="/topics">All topics</a>
        </p>
      </PageHeader>
      {posts.length ? (
        <Section id="t-posts" title="Writing" hue="post">
          <PostList posts={posts} />
        </Section>
      ) : null}
      {notes.length ? (
        <Section id="t-notes" title="Notes" hue="note">
          <NoteList notes={notes} />
        </Section>
      ) : null}
      {prs.length ? (
        <Section id="t-prs" title="Pull requests" hue="merged">
          <PrList prs={prs} />
        </Section>
      ) : null}
      {reading.length ? (
        <Section id="t-reading" title="Reading" hue="reading">
          <ResourceList items={reading} />
        </Section>
      ) : null}
    </Container>
  );
}
