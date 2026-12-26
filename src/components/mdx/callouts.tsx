import type { ReactNode } from "react";

/** A caveat that belongs next to the numbers it qualifies. */
export function Caveat({ title = "Caveat", children }: { title?: string; children: ReactNode }) {
  return (
    <aside role="note" className="aside caveat">
      <p>
        <strong>{title}</strong>
      </p>
      {children}
    </aside>
  );
}

/** A neutral aside: context, a definition, a pointer. */
export function Note({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside role="note" className="aside">
      {title ? (
        <p>
          <strong>{title}</strong>
        </p>
      ) : null}
      {children}
    </aside>
  );
}

/** The one-paragraph answer, up front, for readers with thirty seconds. */
export function TLDR({ children }: { children: ReactNode }) {
  return (
    <div className="in-short">
      <p>
        <strong>In short</strong>
      </p>
      {children}
    </div>
  );
}

/** A figure with a caption, for charts and interactive explainers. */
export function Figure({ caption, children, wide = false }: { caption?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <figure className={`not-prose my-10 ${wide ? "lg:-mx-16" : ""}`}>
      {children}
      {caption ? (
        <figcaption className="mt-3 font-sans text-[0.95rem] leading-normal text-muted [&_a]:underline">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
