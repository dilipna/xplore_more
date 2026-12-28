import "katex/dist/katex.min.css";
import { notFound } from "next/navigation";
import { DraftBanner, Neighbours, ReportIssue } from "@/components/article";
import { Drawing } from "@/components/drawing";
import { Container, Crumbs, FurtherReading, Tags } from "@/components/lists";
import { Toc } from "@/components/toc";
import { adjacent, getPost, getPosts, relatedPosts, seriesOf } from "@/lib/content";
import { drawingFor } from "@/lib/drawings";
import { longDate, rfc3339 } from "@/lib/format";
import { loadPostBody } from "@/lib/mdx";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { resolveResources } from "@/lib/resources";
import { site } from "@/site.config";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) return {};
  return pageMeta({
    title: post.title,
    description: post.summary,
    path: post.url,
    type: "article",
    publishedTime: rfc3339(post.date),
    modifiedTime: post.updated ? rfc3339(post.updated) : undefined,
    tags: post.tags,
    canonical: post.canonical,
    noindex: post.draft,
  });
}

export default async function PostPage({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const Body = await loadPostBody(post.dir);
  const series = seriesOf(post);
  const related = relatedPosts(post).filter((p) => !series.includes(p)); // the series list already has those
  const { newer, older } = adjacent(getPosts(), post.slug);
  const strip = drawingFor(post.slug);

  return (
    <Container section="/blog">
      <article>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@type": "BlogPosting",
            headline: post.title,
            description: post.summary,
            datePublished: rfc3339(post.date),
            dateModified: rfc3339(post.updated ?? post.date),
            url: `${site.url}${post.url}`,
            mainEntityOfPage: `${site.url}${post.url}`,
            image: `${site.url}${post.url}/opengraph-image`,
            keywords: post.tags.join(", "),
            wordCount: post.words,
            author: personJsonLd(),
          })}
        />
        <header className="article-head">
          <Crumbs trail={[{ href: "/blog", label: "Writing" }]} />
          {strip ? <Drawing data={strip} /> : null}
          <h1>{post.title}</h1>
          <p className="lede">{post.summary}</p>
          <p className="facts">
            <time dateTime={post.date}>{longDate(post.date)}</time>
            {post.updated ? (
              <span>
                updated <time dateTime={post.updated}>{longDate(post.updated)}</time>
              </span>
            ) : null}
            <span>{post.readingMinutes} min read</span>
            <span>
              <Tags tags={post.tags} />
            </span>
          </p>
          <Toc headings={post.headings} />
        </header>
        <div className="article-main">
            {post.draft ? <DraftBanner /> : null}
            <div className="body">
              <Body />
            </div>
            <FurtherReading items={resolveResources(post.resources, post.url)} />
            <footer data-no-print>
              {series.length > 1 ? (
                <>
                  <p>This is part of a series, {post.series}:</p>
                  <ol>
                    {series.map((p) => (
                      <li key={p.slug}>{p.slug === post.slug ? <strong>{p.title}</strong> : <a href={p.url}>{p.title}</a>}</li>
                    ))}
                  </ol>
                </>
              ) : null}
              {related.length ? (
                <>
                  <p>Related posts:</p>
                  <ul>
                    {related.map((p) => (
                      <li key={p.slug}>
                        <a href={p.url}>{p.title}</a>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <Neighbours newer={newer} older={older} label="writing" />
              <ReportIssue title={post.title} path={post.url} />
            </footer>
        </div>
      </article>
    </Container>
  );
}
