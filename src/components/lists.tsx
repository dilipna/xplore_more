import Link from "next/link";
import type { ReactNode } from "react";
import type { Note, Post } from "@/lib/content";
import { getPost, topicMap } from "@/lib/content";
import { shortDate } from "@/lib/format";
import type { Contribution } from "@/lib/oss";
import { compactNumber } from "@/lib/format";
import { ArrowRight } from "./icons";
import { StatusChip } from "./pr-status";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[44rem] px-5 sm:px-6 ${className}`}>{children}</div>;
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <header className="pb-8 pt-12 sm:pt-16">
      {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
      <h1 className="font-serif text-[2.2rem] font-semibold leading-[1.15] tracking-tight text-ink sm:text-[2.6rem]">{title}</h1>
      {children ? <div className="mt-4 max-w-[38rem] font-serif text-[1.15rem] leading-relaxed text-muted">{children}</div> : null}
    </header>
  );
}

export function SectionHeading({ title, href, linkLabel, id }: { title: string; href?: string; linkLabel?: string; id?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-4 border-b border-line pb-2">
      <h2 id={id} className="eyebrow">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="group inline-flex items-center gap-1 font-sans text-[0.8rem] text-muted hover:text-ink">
          {linkLabel ?? "All"}
          <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}

export function Tags({ tags, className = "" }: { tags: string[]; className?: string }) {
  const topics = topicMap();
  return (
    <ul className={`card-raise flex flex-wrap gap-x-3 ${className}`}>
      {tags.map((t) => (
        <li key={t}>
          <Link
            href={`/topics/${t}`}
            className="inline-flex min-h-6 items-center font-sans text-[0.78rem] text-muted underline-offset-2 hover:text-accent hover:underline"
          >
            #{topics.get(t)?.slug ?? t}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function DraftBadge() {
  return (
    <span className="ml-2 rounded bg-warn-soft px-1.5 py-0.5 align-middle font-sans text-[0.65rem] font-semibold uppercase tracking-wide text-warn">
      draft
    </span>
  );
}

export function PostItem({ post, dateStyle = "short" }: { post: Post; dateStyle?: "short" | "day" }) {
  return (
    <article className="card py-5">
      <div className="flex items-baseline gap-3 font-sans text-[0.8rem] text-muted">
        <time dateTime={post.date} className="font-mono tnum">
          {dateStyle === "day" ? shortDate(post.date).replace(/, \d{4}$/, "") : shortDate(post.date)}
        </time>
        <span aria-hidden>·</span>
        <span>{post.readingMinutes} min read</span>
      </div>
      <h3 className="mt-1.5 font-serif text-[1.3rem] font-semibold leading-snug tracking-tight text-ink">
        <Link href={post.url} className="card-anchor hover:text-accent" data-nav-item>
          {post.title}
        </Link>
        {post.draft ? <DraftBadge /> : null}
      </h3>
      <p className="mt-1.5 font-serif text-[1.02rem] leading-relaxed text-muted">{post.summary}</p>
      <Tags tags={post.tags} className="mt-2" />
    </article>
  );
}

export function NoteItem({ note }: { note: Note }) {
  return (
    <article className="card py-3 sm:flex sm:gap-4">
      <time dateTime={note.date} className="block shrink-0 pt-0.5 font-mono text-[0.78rem] text-muted tnum sm:w-[7rem]">
        {shortDate(note.date)}
      </time>
      <div className="min-w-0">
        <h3 className="font-serif text-[1.08rem] font-medium leading-snug text-ink">
          <Link href={note.url} className="card-anchor hover:text-accent" data-nav-item>
            {note.title}
          </Link>
          {note.draft ? <DraftBadge /> : null}
        </h3>
        <p className="mt-0.5 line-clamp-2 font-sans text-[0.85rem] leading-relaxed text-muted">{note.summary}</p>
      </div>
    </article>
  );
}

export function PrRow({ c, showSummary = true }: { c: Contribution; showSummary?: boolean }) {
  // Link the write-up only once it is published (or visible as a draft locally).
  const writeup = c.writeup ? getPost(c.writeup) : undefined;
  return (
    <article id={c.anchor} className="card scroll-mt-24 py-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-sans text-[0.8rem] text-muted">
        <StatusChip status={c.status} />
        <span className="font-medium text-ink">{c.repo}</span>
        <span className="font-mono tnum">#{c.number}</span>
        {c.stars >= 100 ? (
          <span className="tnum" title={`${c.stars.toLocaleString("en-US")} GitHub stars`}>
            ★ {compactNumber(c.stars)}
          </span>
        ) : null}
      </div>
      <h3 className="mt-1.5 font-serif text-[1.08rem] font-medium leading-snug text-ink">
        <a href={c.url} className="card-anchor hover:text-accent" data-nav-item>
          {c.title}
        </a>
      </h3>
      {showSummary ? <p className="mt-1 font-serif text-[0.98rem] leading-relaxed text-muted">{c.summary}</p> : null}
      <p className="mt-1.5 flex flex-wrap gap-x-3 font-sans text-[0.75rem] text-faint">
        <span>
          {c.status === "merged" ? "Merged" : c.status === "open" ? "Opened" : "Closed"}{" "}
          <time dateTime={c.date}>{shortDate(c.date)}</time>
        </span>
        <span className="font-mono tnum">
          <span className="text-accent">+{c.additions.toLocaleString("en-US")}</span>{" "}
          <span>−{c.deletions.toLocaleString("en-US")}</span>
        </span>
        {writeup ? (
          <Link href={writeup.url} className="card-raise font-medium text-accent hover:underline">
            Read the write-up →
          </Link>
        ) : null}
      </p>
    </article>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="py-6 font-serif text-[1.05rem] italic text-muted">{children}</p>;
}
