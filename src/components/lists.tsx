import { Fragment, type ReactNode } from "react";
import type { Note, Post } from "@/lib/content";
import { getPost, topicMap } from "@/lib/content";
import { drawingFor, KIND_COLORS } from "@/lib/drawings";
import { compactNumber, shortDate } from "@/lib/format";
import type { Contribution } from "@/lib/oss";
import type { Resource } from "@/lib/resources";
import { Drawing } from "./drawing";
import { DiffStat, StatusWord } from "./pr-status";

/** The page shell. `section` is the header link to mark as current. */
export function Container({ section, children }: { section?: string; children: ReactNode }) {
  return (
    <div className="page prose" data-section={section}>
      {children}
    </div>
  );
}

type Crumb = { href: string; label: string };

/** Where this page sits: Home, then any pages above it, then its own name. */
export function Crumbs({ trail = [], here }: { trail?: Crumb[]; here?: string }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs" data-no-print>
      <a href="/">Home</a>
      {trail.map((t) => (
        <Fragment key={t.href}>
          <span aria-hidden>›</span>
          <a href={t.href}>{t.label}</a>
        </Fragment>
      ))}
      {here ? (
        <>
          <span aria-hidden>›</span>
          <span aria-current="page">{here}</span>
        </>
      ) : null}
    </nav>
  );
}

export function PageHeader({ title, trail, crumb = title, children }: { title: string; trail?: Crumb[]; crumb?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <Crumbs trail={trail} here={crumb} />
      <h1>{title}</h1>
      {children ? <div className="lede">{children}</div> : null}
    </header>
  );
}

/** The colour a section or list takes: blue posts, orange notes, green pull requests, violet reading. */
export type Hue = "post" | "note" | "merged" | "reading" | "lab" | "time" | "me" | "project";

/** A heading, an optional sentence under it, and the content. */
export function Section({ id, title, aside, hue, children }: { id: string; title: string; aside?: ReactNode; hue?: Hue; children: ReactNode }) {
  return (
    <section className={hue ? `row c-${hue}` : "row"} aria-labelledby={id}>
      <div className="row-head">
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      <div className="row-body">{children}</div>
    </section>
  );
}

export function Tags({ tags }: { tags: string[] }) {
  const topics = topicMap();
  return (
    <>
      {tags.map((t, i) => (
        <span key={t}>
          {i ? ", " : ""}
          <a href={`/topics/${t}`}>{topics.get(t)?.label ?? t}</a>
        </span>
      ))}
    </>
  );
}

/** The button at the right of a card. The card's title link covers it, so it is decoration only. */
export const Go = ({ children }: { children: string }) => (
  <span className="go" aria-hidden>
    {children}
  </span>
);

/** The topics these posts or notes cover, most used first, each linking to its page. */
export function TopicSide({ items }: { items: Array<{ tags: string[] }> }) {
  const topics = topicMap();
  const counts = new Map<string, number>();
  for (const tag of items.flatMap((i) => i.tags)) if (topics.has(tag)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return (
    <aside className="side" aria-labelledby="side-topics">
      <h2 id="side-topics">Topics</h2>
      <ul>
        {[...counts]
          .sort((a, b) => b[1] - a[1])
          .map(([slug, n]) => (
            <li key={slug}>
              <a href={`/topics/${slug}`}>{topics.get(slug)!.label}</a>
              <span className="n">{n}</span>
            </li>
          ))}
      </ul>
    </aside>
  );
}

const Draft = ({ on }: { on: boolean }) => (on ? <strong className="text-warn"> [draft]</strong> : null);

/** Posts. With `drawings`, each one opens with the strip drawn from its data. */
export function PostList({ posts, drawings = false, label }: { posts: Post[]; drawings?: boolean; label?: (p: Post) => string }) {
  return (
    <ul className={drawings ? "entries drawn c-post" : "entries c-post"}>
      {posts.map((p) => {
        const strip = drawings ? drawingFor(p.slug) : undefined;
        return (
          <li key={p.slug} className="card">
            {strip ? <Drawing data={strip} /> : null}
            <div className="card-main">
              <a href={p.url} className="title">
                {p.title}
              </a>
              <Draft on={p.draft} />
              <p className="about">{p.summary}</p>
              <p className="facts">
                {label ? <span>{label(p)}</span> : null}
                <time dateTime={p.date}>{shortDate(p.date)}</time>
                <span>{p.readingMinutes} min read</span>
              </p>
            </div>
            <Go>Read post</Go>
          </li>
        );
      })}
    </ul>
  );
}

export function NoteList({ notes, summaries = true }: { notes: Note[]; summaries?: boolean }) {
  return (
    <ul className={`entries marked c-note${summaries ? "" : " compact"}`}>
      {notes.map((n) => (
        <li key={n.slug} className="card">
          <span className="note-mark" aria-hidden>
            {n.mark}
          </span>
          <div className="card-main">
            <a href={n.url} className="title">
              {n.title}
            </a>
            <Draft on={n.draft} />
            {summaries ? <p className="about">{n.summary}</p> : null}
            <p className="facts">
              <time dateTime={n.date}>{shortDate(n.date)}</time>
            </p>
          </div>
          <Go>Read note</Go>
        </li>
      ))}
    </ul>
  );
}

export function PrList({ prs, summaries = true }: { prs: Contribution[]; summaries?: boolean }) {
  return (
    <ul className="entries compact c-merged">
      {prs.map((c) => {
        // Link the write-up only once it is published (or visible as a draft locally).
        const writeup = c.writeup ? getPost(c.writeup) : undefined;
        return (
          <li key={c.key} id={summaries ? c.anchor : undefined} className="card">
            <div className="card-main">
            <a href={c.url} className="title">
              {c.title}
            </a>
            <p className="facts">
              <StatusWord status={c.status} />
              <span>
                {c.repo} #{c.number}
              </span>
              <time dateTime={c.date}>
                {c.status === "open" ? "opened " : ""}
                {shortDate(c.date)}
              </time>
              <span>
                +{c.additions.toLocaleString("en-US")} −{c.deletions.toLocaleString("en-US")}
              </span>
              {summaries && c.stars >= 100 ? <span>{compactNumber(c.stars)} stars</span> : null}
            </p>
            <DiffStat additions={c.additions} deletions={c.deletions} />
            {(summaries && c.summary) || writeup ? (
              <p className="about">
                {summaries ? c.summary : null}
                {writeup ? (
                  <span className="c-post">
                    {" "}
                    Write-up: <a href={writeup.url}>{writeup.title}</a>
                  </span>
                ) : null}
              </p>
            ) : null}
            </div>
            <Go>View on GitHub</Go>
          </li>
        );
      })}
    </ul>
  );
}

export function ResourceList({ items }: { items: Resource[] }) {
  return (
    <ul className={`entries c-reading ${items.length > 3 ? "library" : "compact"}`}>
      {items.map((r) => (
        <li key={r.id} className="card">
          <div className="card-main">
            <a href={r.url} rel="noopener" className="title">
              {r.title}
            </a>
            <p className="facts">
              <span style={{ color: KIND_COLORS[r.kind] }}>{r.kind}</span>
              <span>{r.by}</span>
            </p>
            <p className="about">{r.why}</p>
          </div>
          <Go>Open</Go>
        </li>
      ))}
    </ul>
  );
}

/** The library entries a post or note names in its frontmatter. */
export function FurtherReading({ items }: { items: Resource[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="further-reading" className="c-reading">
      <h2 id="further-reading">Further reading</h2>
      <ResourceList items={items} />
    </section>
  );
}
