import type { ReactNode } from "react";

/** A caveat that belongs next to the numbers it qualifies. */
export function Caveat({ title = "Caveat", children }: { title?: string; children: ReactNode }) {
  return (
    <aside
      role="note"
      className="not-prose my-7 border border-warn/25 bg-warn-soft px-5 py-4 font-sans text-[0.93rem] leading-relaxed text-ink"
    >
      <p className="mb-1 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-warn">{title}</p>
      <div className="[&_a]:text-ink [&_a]:underline [&_code]:font-mono [&_code]:text-[0.85em] [&_p+p]:mt-2">{children}</div>
    </aside>
  );
}

/** A neutral aside: context, a definition, a pointer. */
export function Note({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside
      role="note"
      className="not-prose my-7 border border-line bg-surface px-5 py-4 font-sans text-[0.93rem] leading-relaxed text-ink"
    >
      {title ? <p className="mb-1 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-muted">{title}</p> : null}
      <div className="[&_a]:text-accent [&_a]:underline [&_code]:font-mono [&_code]:text-[0.85em] [&_p+p]:mt-2">{children}</div>
    </aside>
  );
}

/** The one-paragraph answer, up front, for readers with thirty seconds. */
export function TLDR({ children }: { children: ReactNode }) {
  return (
    <div className="not-prose my-8 border-l-[3px] border-accent pl-5 font-serif text-[1.08rem] leading-relaxed text-ink">
      <p className="mb-1 font-sans text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-accent">In short</p>
      <div className="[&_a.metric]:text-ink [&_a:not(.metric)]:text-accent [&_a:not(.metric)]:underline [&_p+p]:mt-3">{children}</div>
    </div>
  );
}

/** A figure with a caption, for charts and interactive explainers. */
export function Figure({ caption, children, wide = false }: { caption?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <figure className={`not-prose my-10 ${wide ? "lg:-mx-16" : ""}`}>
      {children}
      {caption ? (
        <figcaption className="mt-3 font-sans text-[0.85rem] leading-relaxed text-muted [&_a]:underline">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
