import "katex/dist/katex.min.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftBanner, Dot, MetaLine, Neighbours, ReportIssue } from "@/components/article";
import { Container, Tags } from "@/components/lists";
import { adjacent, getNote, getNotes } from "@/lib/content";
import { longDate, rfc3339 } from "@/lib/format";
import { loadNoteBody } from "@/lib/mdx";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { site } from "@/site.config";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getNotes().map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({ params }: Props) {
  const note = getNote((await params).slug);
  if (!note) return {};
  return pageMeta({
    title: note.title,
    description: note.summary,
    path: note.url,
    type: "article",
    publishedTime: rfc3339(note.date),
    tags: note.tags,
    noindex: note.draft,
  });
}

export default async function NotePage({ params }: Props) {
  const note = getNote((await params).slug);
  if (!note) notFound();
  const Body = await loadNoteBody(note.stem);
  const { newer, older } = adjacent(getNotes(), note.slug);
  return (
    <Container>
      <article>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@type": "BlogPosting",
            headline: note.title,
            description: note.summary,
            datePublished: rfc3339(note.date),
            url: `${site.url}${note.url}`,
            author: personJsonLd(),
          })}
        />
        <header className="pb-6 pt-12 sm:pt-16">
          <p className="eyebrow mb-4">
            <Link href="/notes" className="hover:text-ink">
              Notes
            </Link>
          </p>
          <h1 className="font-serif text-[1.9rem] font-semibold leading-[1.2] tracking-tight text-ink text-balance sm:text-[2.2rem]">
            {note.title}
          </h1>
          <MetaLine>
            <time dateTime={note.date}>{longDate(note.date)}</time>
            <Dot />
            <span>{note.readingMinutes} min read</span>
          </MetaLine>
          <Tags tags={note.tags} className="mt-3" />
        </header>
        {note.draft ? <DraftBanner /> : null}
        <div className="prose">
          <Body />
        </div>
        <ReportIssue title={note.title} path={note.url} />
        <Neighbours newer={newer} older={older} label="notes" />
      </article>
    </Container>
  );
}
