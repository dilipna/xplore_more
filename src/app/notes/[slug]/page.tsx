import "katex/dist/katex.min.css";
import { notFound } from "next/navigation";
import { DraftBanner, Neighbours, ReportIssue } from "@/components/article";
import { Container, Crumbs, FurtherReading, Tags } from "@/components/lists";
import { adjacent, getNote, getNotes } from "@/lib/content";
import { longDate, rfc3339 } from "@/lib/format";
import { loadNoteBody } from "@/lib/mdx";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { resolveResources } from "@/lib/resources";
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
    <Container section="/notes">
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
        <header className="article-head">
          <Crumbs trail={[{ href: "/notes", label: "Notes" }]} />
          {note.mark ? (
            <p className="note-mark" aria-hidden>
              {note.mark}
            </p>
          ) : null}
          <h1>{note.title}</h1>
          <p className="facts">
            <time dateTime={note.date}>{longDate(note.date)}</time>
            <span>
              <Tags tags={note.tags} />
            </span>
          </p>
        </header>
        <div className="article-main">
            {note.draft ? <DraftBanner /> : null}
            <div className="body">
              <Body />
            </div>
            <FurtherReading items={resolveResources(note.resources, note.url)} />
            <footer data-no-print>
              <Neighbours newer={newer} older={older} label="notes" />
              <ReportIssue title={note.title} path={note.url} />
            </footer>
        </div>
      </article>
    </Container>
  );
}
