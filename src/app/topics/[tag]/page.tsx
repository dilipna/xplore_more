import Link from "next/link";
import { notFound } from "next/navigation";
import { Container, NoteItem, PageHeader, PostItem, PrRow } from "@/components/lists";
import { getNotes, getPosts, getTopics } from "@/lib/content";
import { pageMeta } from "@/lib/meta";
import { getContributions } from "@/lib/oss";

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
  return (
    <Container>
      <PageHeader
        title={topic.label}
        eyebrow={
          <Link href="/topics" className="hover:text-ink">
            Topics
          </Link>
        }
      >
        <p>{topic.description}</p>
      </PageHeader>
      {posts.length ? (
        <section aria-labelledby="t-posts" className="mb-12">
          <h2 id="t-posts" className="eyebrow border-b border-line pb-2">
            Writing
          </h2>
          <div className="divide-y divide-line">
            {posts.map((p) => (
              <PostItem key={p.slug} post={p} />
            ))}
          </div>
        </section>
      ) : null}
      {notes.length ? (
        <section aria-labelledby="t-notes" className="mb-12">
          <h2 id="t-notes" className="eyebrow border-b border-line pb-2">
            Notes
          </h2>
          <div className="divide-y divide-line">
            {notes.map((n) => (
              <NoteItem key={n.slug} note={n} />
            ))}
          </div>
        </section>
      ) : null}
      {prs.length ? (
        <section aria-labelledby="t-prs" className="mb-12">
          <h2 id="t-prs" className="eyebrow border-b border-line pb-2">
            Pull requests
          </h2>
          <div className="divide-y divide-line">
            {prs.map((c) => (
              <PrRow key={c.key} c={c} />
            ))}
          </div>
        </section>
      ) : null}
    </Container>
  );
}
