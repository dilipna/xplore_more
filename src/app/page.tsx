import { ActivityLegend, ActivityStrip } from "@/components/activity";
import { Container, NoteList, PostList, PrList, Section } from "@/components/lists";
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
      <header className="hero">
        <h1>{site.tagline}</h1>
        <p className="lede">{site.intro}</p>
        {site.openToWork.show ? <p className="status">{site.openToWork.text}</p> : null}
        <div className="buttons">
          <a href="/about" className="button primary">
            About me
          </a>
          <a href={githubUrl()} rel="me noopener" className="button">
            GitHub
          </a>
          <a href={site.linkedin} rel="me noopener" className="button">
            LinkedIn
          </a>
        </div>
      </header>

      <Section id="activity" title="What I've shipped" aside={<ActivityLegend />}>
        <ActivityStrip />
        <p className="more">
          One dot for each, on the day it went out. <a href="/timeline">See them all in the timeline</a>
        </p>
      </Section>

      {series.length ? (
        <Section
          id="start"
          title="Start here"
          aside={
            <p>
              A series: {SERIES.toLowerCase()}. The <a href="/lab">lab</a> has interactive versions.
            </p>
          }
        >
          <ol className="cards">
            {series.map((p, i) => (
              <li key={p.slug}>
                <small>
                  Part {p.part ?? i + 1}, {p.readingMinutes} min read
                </small>
                <br />
                <a href={p.url} className="title">
                  {p.title}
                </a>
                <p className="about">{p.summary}</p>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      <Section id="writing" title="Writing">
        <PostList posts={posts.filter((p) => p.series !== SERIES).slice(0, 8)} />
        <p className="more">
          <a href="/blog">All {plural(posts.length, "post")}</a>
        </p>
      </Section>

      <Section id="notes" title="Notes" aside={<p>Short things I learned, usually the hard way.</p>}>
        <NoteList notes={notes.slice(0, 6)} summaries={false} />
        <p className="more">
          <a href="/notes">All {plural(notes.length, "note")}</a>
        </p>
      </Section>

      <Section
        id="open-source"
        title="Open source"
        aside={
          <p>
            {plural(stats.merged, "pull request")} merged in {plural(stats.mergedRepos, "repository", "repositories")} I
            don&apos;t maintain, and {stats.open} in review, counted from GitHub on {shortDate(stats.asOf)}.
          </p>
        }
      >
        <PrList prs={merged} summaries={false} />
        <p className="more">
          <a href="/open-source">All pull requests</a>
        </p>
      </Section>

      <Section id="topics" title="Topics">
        <ul className="chips">
          {topics.map((t) => (
            <li key={t.slug}>
              <a href={`/topics/${t.slug}`}>
                {t.label}
                <span className="n">{counts.get(t.slug)}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="more">
          There&apos;s also a <a href="/resources">library of {getResources().length} papers, docs and essays</a> on these
          subjects, each with a line on what it&apos;s good for.
        </p>
      </Section>

      {now ? (
        <Section id="now" title={`Now, ${monthYear(now.month)}`}>
          <p>{now.summary ?? now.excerpt}</p>
          <p className="more">
            <a href="/now">What I&apos;m doing now</a>
          </p>
        </Section>
      ) : null}
    </Container>
  );
}
