import { Container, NoteList, PostList, PrList } from "@/components/lists";
import { getNotes, getNowEntries, getPosts, getTopics, tagCounts } from "@/lib/content";
import { monthYear, plural, shortDate } from "@/lib/format";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { getContributions, ossStats } from "@/lib/oss";
import { getResources } from "@/lib/resources";
import { githubUrl, site } from "@/site.config";

export const metadata = pageMeta({ path: "/" });

const SERIES = "Inside an inference server";

export default function HomePage() {
  const posts = getPosts();
  const series = posts.filter((p) => p.series === SERIES).sort((a, b) => (a.part ?? 99) - (b.part ?? 99));
  const notes = getNotes();
  const merged = getContributions().filter((c) => c.status === "merged").slice(0, 5);
  const stats = ossStats();
  const now = getNowEntries()[0];
  const counts = tagCounts();
  const topics = getTopics().filter((t) => counts.has(t.slug));

  return (
    <Container>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ ...personJsonLd(), description: site.description })} />
      <h1>{site.name}</h1>
      <p>
        <strong>{site.tagline}</strong>
      </p>
      <p>{site.intro}</p>
      {site.openToWork.show ? <p>{site.openToWork.text}</p> : null}
      <p>
        <a href="/about">About me</a>, <a href={githubUrl()} rel="me noopener">GitHub</a>,{" "}
        <a href={site.linkedin} rel="me noopener">LinkedIn</a>, <a href="/rss.xml">RSS</a>
      </p>

      {series.length ? (
        <>
          <h2>Start here: {SERIES.toLowerCase()}</h2>
          <ol>
            {series.map((p) => (
              <li key={p.slug}>
                <a href={p.url}>{p.title}</a>
              </li>
            ))}
          </ol>
          <p>
            The <a href="/lab">lab</a> has interactive versions of these.
          </p>
        </>
      ) : null}

      <h2>Writing</h2>
      <PostList posts={posts.filter((p) => p.series !== SERIES).slice(0, 8)} />
      <p>
        <a href="/blog">All {plural(posts.length, "post")}</a>
      </p>

      <h2>Notes</h2>
      <p>Short things I learned, usually the hard way.</p>
      <NoteList notes={notes.slice(0, 8)} summaries={false} />
      <p>
        <a href="/notes">All {plural(notes.length, "note")}</a>, or <a href="/timeline">everything in date order</a>
      </p>

      <h2>Topics</h2>
      <ul className="two-col sm:columns-2">
        {topics.map((t) => (
          <li key={t.slug}>
            <a href={`/topics/${t.slug}`}>{t.label}</a> ({counts.get(t.slug)})
          </li>
        ))}
      </ul>
      <p>
        There&apos;s also a <a href="/resources">library of {getResources().length} papers, docs and essays</a> on these
        subjects, each with a line on what it&apos;s good for.
      </p>

      <h2>Open source</h2>
      <p>
        {plural(stats.merged, "pull request")} merged in {plural(stats.mergedRepos, "repository", "repositories")} I don&apos;t
        maintain, and {stats.open} in review, counted from GitHub on {shortDate(stats.asOf)}. The latest merged:
      </p>
      <PrList prs={merged} summaries={false} />
      <p>
        <a href="/open-source">All pull requests</a>
      </p>

      {now ? (
        <>
          <h2>Now, {monthYear(now.month)}</h2>
          <p>
            {now.summary ?? now.excerpt} <a href="/now">What I&apos;m doing now</a>
          </p>
        </>
      ) : null}
    </Container>
  );
}
