"use client";

import { useEffect, useState } from "react";
import type { Heading } from "@/lib/content";

function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        const first = ids.find((id) => visible.has(id));
        if (first) setActive(first);
      },
      { rootMargin: "-72px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}

function List({ headings, active }: { headings: Heading[]; active: string | null }) {
  return (
    <ol className="space-y-1.5 font-sans text-[0.82rem] leading-snug">
      {headings.map((h) => (
        <li key={h.id} className={h.depth === 3 ? "pl-3" : ""}>
          <a
            href={`#${h.id}`}
            aria-current={active === h.id ? "location" : undefined}
            className={`block border-l-2 pl-3 transition-colors ${
              active === h.id ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Sticky sidebar on wide screens. */
export function TocSidebar({ headings }: { headings: Heading[] }) {
  const active = useActiveHeading(headings.map((h) => h.id));
  if (headings.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto pb-8">
      <p className="eyebrow mb-3">On this page</p>
      <List headings={headings} active={active} />
    </nav>
  );
}

/** Collapsible list at the top of the article on narrow screens. */
export function TocInline({ headings }: { headings: Heading[] }) {
  if (headings.length < 2) return null;
  return (
    <details className="mb-8 rounded-lg border border-line px-4 py-3 xl:hidden" data-no-print>
      <summary className="cursor-pointer font-sans text-[0.85rem] font-medium text-ink">On this page</summary>
      <div className="mt-3">
        <List headings={headings} active={null} />
      </div>
    </details>
  );
}
