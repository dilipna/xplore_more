import type { ReactNode } from "react";
import type { Note, Post } from "@/lib/content";
import { getPost, topicMap } from "@/lib/content";
import { compactNumber, shortDate } from "@/lib/format";
import type { Contribution } from "@/lib/oss";
import type { Resource } from "@/lib/resources";
import { StatusChip } from "./pr-status";

/** The one page column. Everything inside is styled as prose, so pages are plain markup. */
export function Container({ children }: { children: ReactNode }) {
  return <div className="page prose">{children}</div>;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header>
      <h1>{title}</h1>
      {children}
    </header>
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
          <a href={p.url}>{p.title}</a>
          <Draft on={p.draft} />
          <br />
          <small>
            <time dateTime={p.date}>{shortDate(p.date)}</time>, {p.readingMinutes} min
          </small>
          <br />
          {p.summary}
        </li>
      ))}
    </ul>
  );
}

export function NoteList({ notes, summaries = true }: { notes: Note[]; summaries?: boolean }) {
  return (
    <ul className={summaries ? "entries" : undefined}>
      {notes.map((n) => (
        <li key={n.slug}>
          <a href={n.url}>{n.title}</a>
          <Draft on={n.draft} />{" "}
          <small>
            <time dateTime={n.date}>{shortDate(n.date)}</time>
          </small>
          {summaries ? (
            <>
              <br />
              {n.summary}
            </>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function PrList({ prs, summaries = true }: { prs: Contribution[]; summaries?: boolean }) {
  return (
    <ul className={summaries ? "entries" : undefined}>
      {prs.map((c) => {
        // Link the write-up only once it is published (or visible as a draft locally).
        const writeup = c.writeup ? getPost(c.writeup) : undefined;
        return (
          <li key={c.key} id={summaries ? c.anchor : undefined}>
            {c.repo}: <a href={c.url}>{c.title}</a>
            <br />
            <small>
              #{c.number}, <StatusChip status={c.status} />
              {c.status === "open" ? " since" : ""} <time dateTime={c.date}>{shortDate(c.date)}</time>
              {summaries ? `, +${c.additions.toLocaleString("en-US")} −${c.deletions.toLocaleString("en-US")}` : ""}
              {summaries && c.stars >= 100 ? `, ${compactNumber(c.stars)} stars` : ""}
            </small>
            {summaries ? (
              <>
                <br />
                {c.summary}
              </>
            ) : null}
            {writeup ? (
              <>
                {" "}
                Write-up: <a href={writeup.url}>{writeup.title}</a>.
              </>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function ResourceList({ items }: { items: Resource[] }) {
  return (
    <ul className="entries">
      {items.map((r) => (
        <li key={r.id}>
          <a href={r.url} rel="noopener">
            {r.title}
          </a>
          <br />
          <small>
            {r.kind}, {r.by}
          </small>
          <br />
          {r.why}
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
