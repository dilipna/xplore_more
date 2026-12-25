import type { Heading } from "@/lib/content";

/** Contents list beside a post, or above it on a phone. Plain anchors, no scroll tracking. */
export function Toc({ headings }: { headings: Heading[] }) {
  if (headings.length < 3) return null;
  return (
    <nav aria-label="Contents" data-no-print>
      <p>
        <strong>Contents</strong>
      </p>
      <ul>
        {headings.map((h) => (
          <li key={h.id} className={h.depth === 3 ? "sub" : undefined}>
            <a href={`#${h.id}`}>{h.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
