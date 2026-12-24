import type { Heading } from "@/lib/content";

/** Contents list at the top of a post. Plain anchors, no scroll tracking. */
export function Toc({ headings }: { headings: Heading[] }) {
  if (headings.length < 3) return null;
  return (
    <nav aria-label="Contents" data-no-print>
      <p>
        <strong>Contents</strong>
      </p>
      <ul>
        {headings.map((h) => (
          <li key={h.id} className={h.depth === 3 ? "ml-6" : undefined}>
            <a href={`#${h.id}`}>{h.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
