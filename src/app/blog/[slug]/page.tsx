import "katex/dist/katex.min.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftBanner, Dot, MetaLine, Neighbours, ReportIssue } from "@/components/article";
import { Tags } from "@/components/lists";
import { TocInline, TocSidebar } from "@/components/toc";
import { adjacent, getPost, getPosts, relatedPosts, seriesOf } from "@/lib/content";
import { longDate, rfc3339, shortDate } from "@/lib/format";
import { loadPostBody } from "@/lib/mdx";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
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
  const related = relatedPosts(post);
  const { newer, older } = adjacent(getPosts(), post.slug);

  return (
    <div className="mx-auto w-full max-w-[44rem] px-5 sm:px-6 xl:grid xl:max-w-[78rem] xl:grid-cols-[minmax(0,1fr)_41rem_minmax(0,1fr)] xl:gap-12 xl:px-8">
      <div aria-hidden className="hidden xl:block" />
      <article className="min-w-0">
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
        <header className="pb-8 pt-12 sm:pt-16">
          <p className="eyebrow mb-4">
            <Link href="/blog" className="hover:text-ink">
              Writing
            </Link>
            {post.series ? <span className="font-normal normal-case tracking-normal"> · {post.series}</span> : null}
          </p>
          <h1 className="font-serif text-[2.1rem] font-semibold leading-[1.15] tracking-tight text-ink text-balance sm:text-[2.6rem]">
            {post.title}
          </h1>
          <p className="mt-4 font-serif text-[1.2rem] leading-relaxed text-muted">{post.summary}</p>
          <MetaLine>
            <time dateTime={post.date}>{longDate(post.date)}</time>
            {post.updated ? (
              <>
                <Dot />
                <span>
                  Updated <time dateTime={post.updated}>{shortDate(post.updated)}</time>
                </span>
              </>
            ) : null}
            <Dot />
            <span>{post.readingMinutes} min read</span>
          </MetaLine>
          <Tags tags={post.tags} className="mt-3" />
        </header>

        {post.draft ? <DraftBanner /> : null}
        <TocInline headings={post.headings} />

        <div className="prose">
          <Body />
        </div>

        {series.length > 1 ? (
          <aside aria-label={`Series: ${post.series}`} className="mt-12 rounded-lg border border-line p-5" data-no-print>
            <p className="eyebrow">Series · {post.series}</p>
            <ol className="mt-3 list-decimal space-y-1 pl-5 font-serif text-[1rem]">
              {series.map((p) => (
                <li key={p.slug}>
                  {p.slug === post.slug ? (
                    <span className="font-semibold text-ink">{p.title}</span>
                  ) : (
                    <Link href={p.url} className="link">
                      {p.title}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </aside>
        ) : null}

        <ReportIssue title={post.title} path={post.url} />
        <Neighbours newer={newer} older={older} label="writing" />

        {related.length ? (
          <section aria-labelledby="related" className="mt-12" data-no-print>
            <h2 id="related" className="eyebrow border-b border-line pb-2">
              Related
            </h2>
            <ul className="mt-3 space-y-2">
              {related.map((p) => (
                <li key={p.slug} className="font-serif text-[1.02rem]">
                  <Link href={p.url} className="link">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
      <aside className="hidden pt-16 xl:block">
        <TocSidebar headings={post.headings} />
      </aside>
    </div>
  );
}
