import type { ReactNode } from "react";
import type { Note, Post } from "@/lib/content";
import { getPost, topicMap } from "@/lib/content";
import { compactNumber, shortDate } from "@/lib/format";
import type { Contribution } from "@/lib/oss";
import type { Resource } from "@/lib/resources";
import { StatusChip } from "./pr-status";

/** The page shell. `section` is the header link to mark as current. */
export function Container({ section, children }: { section?: string; children: ReactNode }) {
  return (
    <div className="page prose" data-section={section}>
      {children}
    </div>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {children ? <div className="lede">{children}</div> : null}
    </header>
  );
}

/** A labelled band of the page: heading (and any aside) on the left, content on the right. */
export function Section({ id, title, aside, children }: { id: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="row" aria-labelledby={id}>
      <div className="row-head">
        <div>
          <h2 id={id}>{title}</h2>
          {aside}
        </div>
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

const Draft = ({ on }: { on: boolean }) => (on ? <strong className="text-warn"> [draft]</strong> : null);

export function PostList({ posts }: { posts: Post[] }) {
  return (
    <ul className="entries">
      {posts.map((p) => (
        <li key={p.slug}>
          <a href={p.url} className="title">
            {p.title}
          </a>
          <Draft on={p.draft} />
          <p className="facts">
            <time dateTime={p.date}>{shortDate(p.date)}</time>
            <span>{p.readingMinutes} min read</span>
          </p>
          <p className="about">{p.summary}</p>
        </li>
      ))}
    </ul>
  );
}

export function NoteList({ notes, summaries = true }: { notes: Note[]; summaries?: boolean }) {
  return (
    <ul className={summaries ? "entries" : "entries compact"}>
      {notes.map((n) => (
        <li key={n.slug}>
          <a href={n.url} className="title">
            {n.title}
          </a>
          <Draft on={n.draft} />
          <p className="facts">
            <time dateTime={n.date}>{shortDate(n.date)}</time>
          </p>
          {summaries ? <p className="about">{n.summary}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export function PrList({ prs, summaries = true }: { prs: Contribution[]; summaries?: boolean }) {
  return (
    <ul className="entries compact">
      {prs.map((c) => {
        // Link the write-up only once it is published (or visible as a draft locally).
        const writeup = c.writeup ? getPost(c.writeup) : undefined;
        return (
          <li key={c.key} id={summaries ? c.anchor : undefined}>
            <a href={c.url} className="title">
              {c.title}
            </a>
            <p className="facts">
              <StatusChip status={c.status} />
              <span>
                {c.repo} #{c.number}
              </span>
              <time dateTime={c.date}>
                {c.status === "open" ? "opened " : ""}
                {shortDate(c.date)}
              </time>
              {summaries ? (
                <span>
                  +{c.additions.toLocaleString("en-US")} −{c.deletions.toLocaleString("en-US")}
                </span>
              ) : null}
              {summaries && c.stars >= 100 ? <span>{compactNumber(c.stars)} stars</span> : null}
            </p>
            {summaries || writeup ? (
              <p className="about">
                {summaries ? c.summary : null}
                {writeup ? (
                  <>
                    {" "}
                    Write-up: <a href={writeup.url}>{writeup.title}</a>
                  </>
                ) : null}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function ResourceList({ items }: { items: Resource[] }) {
  return (
    <ul className={items.length > 3 ? "entries library" : "entries compact"}>
      {items.map((r) => (
        <li key={r.id}>
          <a href={r.url} rel="noopener" className="title">
            {r.title}
          </a>
          <p className="facts">
            <span className="pill">{r.kind}</span>
            <span>{r.by}</span>
          </p>
          <p className="about">{r.why}</p>
        </li>
      ))}
    </ul>
  );
}

/** The library entries a post or note names in its frontmatter. */
export function FurtherReading({ items }: { items: Resource[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="further-reading">
      <h2 id="further-reading">Further reading</h2>
      <ResourceList items={items} />
    </section>
  );
}
