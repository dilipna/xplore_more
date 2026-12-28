import type { ReactNode } from "react";
import { ActivityLegend, ActivityStrip } from "@/components/activity";
import { Drawing, RequestNumbers } from "@/components/drawing";
import { Container, NoteList, PostList, PrList, Section } from "@/components/lists";
import { Lately, MergedInto } from "@/components/projects";
import { getNotes, getNowEntries, getPosts, getTopics, tagCounts } from "@/lib/content";
import { shelf } from "@/lib/drawings";
import { monthYear, plural, shortDate } from "@/lib/format";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { getContributions, ossStats } from "@/lib/oss";
import { getResources } from "@/lib/resources";
import { githubUrl, site } from "@/site.config";

export const metadata = pageMeta({ path: "/" });

const SERIES = "Inside an inference server";

/** The tagline, with the phrases named in site.config marked up. */
function Tagline() {
  let rest: string = site.tagline;
  const out: ReactNode[] = [];
  for (const [kind, phrase] of Object.entries(site.taglineMarks)) {
    const at = rest.indexOf(phrase);
    if (at < 0) continue;
    out.push(rest.slice(0, at), <span key={kind} className={`mark-${kind}`}>{phrase}</span>);
    rest = rest.slice(at + phrase.length);
  }
  return (
    <h1>
      {out}
      {rest}
    </h1>
  );
}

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
        <Tagline />
        <p>{site.intro}</p>
        {site.openToWork.show ? (
          <p>
            <mark>{site.openToWork.text}</mark>
          </p>
        ) : null}
        <div className="actions">
          <a href="/blog" className="btn btn-primary">
            Read the posts
          </a>
          <a href="/projects" className="btn btn-ghost">
            See my projects
          </a>
        </div>
        <p className="links">
          <a href="/about">More about me</a>, my <a href="/resume">résumé</a>,{" "}
          <a href={githubUrl()} rel="me noopener">
            GitHub
          </a>{" "}
          and my{" "}
          <a href={site.linkedin} rel="me noopener">
            LinkedIn
          </a>
          .
        </p>
        <dl className="stats">
          {[
            [stats.merged, "pull requests merged"],
            [stats.mergedRepos, "projects that merged them"],
            [posts.length, "posts"],
            [notes.length, "notes"],
          ].map(([n, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      </header>

      <Section
        id="merged-into"
        title="Projects that have merged my code"
        hue="merged"
        aside={
          <p>
            {plural(stats.merged, "pull request")} in {plural(stats.mergedRepos, "project")} I don&apos;t maintain. Each name opens
            them on GitHub, and a bigger name has more stars.
          </p>
        }
      >
        <MergedInto />
      </Section>

      <Section id="lately" title="Lately" hue="project" aside={<p>Updated from GitHub by itself.</p>}>
        <Lately />
        <p className="more">
          <a href="/projects">All my projects</a>
        </p>
      </Section>

      <RequestNumbers />

      {series.length ? (
        <Section
          id="start"
          title="Start here"
          hue="post"
          aside={
            <p>
              {plural(series.length, "post")} on what happens inside an inference server. Every strip of colour is drawn from that
              post&apos;s own data. The{" "}
              <a href="/lab" className="c-lab">
                lab
              </a>{" "}
              has versions you can change.
            </p>
          }
        >
          <PostList posts={series} drawings />
        </Section>
      ) : null}

      <Section id="writing" title="More writing" hue="post">
        <PostList posts={posts.filter((p) => p.series !== SERIES).slice(0, 8)} />
        <p className="more">
          <a href="/blog">All {plural(posts.length, "post")}</a>
        </p>
      </Section>

      <Section id="notes" title="Notes" hue="note" aside={<p>Short things I learned, usually the hard way.</p>}>
        <NoteList notes={notes.slice(0, 6)} summaries={false} />
        <p className="more">
          <a href="/notes">All {plural(notes.length, "note")}</a>
        </p>
      </Section>

      <Section id="activity" title="What I've shipped" hue="time" aside={<ActivityLegend />}>
        <ActivityStrip />
        <p className="more">
          <a href="/timeline">The same thing as a list, day by day</a>
        </p>
      </Section>

      <Section
        id="open-source"
        title="Open source"
        hue="merged"
        aside={
          <p>
            The latest merged, with {stats.open} more in review, counted from GitHub on {shortDate(stats.asOf)}.
          </p>
        }
      >
        <PrList prs={merged} summaries={false} />
        <p className="more">
          <a href="/open-source">All pull requests</a>
        </p>
      </Section>

      <Section
        id="library"
        title="Things to read"
        hue="reading"
        aside={
          <p>
            <a href="/resources">{getResources().length} papers, docs, books and essays</a>, each with a line on what it&apos;s good for.
          </p>
        }
      >
        <Drawing data={shelf()} caption={false} />
      </Section>

      <Section id="topics" title="Topics">
        <ul className="run big">
          {topics.map((t) => (
            <li key={t.slug}>
              <a href={`/topics/${t.slug}`}>{t.label}</a>
              <span className="n">{counts.get(t.slug)}</span>
            </li>
          ))}
        </ul>
      </Section>

      {now ? (
        <Section id="now" title={`Now, ${monthYear(now.month)}`} hue="me">
          <p>{now.summary ?? now.excerpt}</p>
          <p className="more">
            <a href="/now">What I&apos;m doing now</a>
          </p>
        </Section>
      ) : null}
    </Container>
  );
}
