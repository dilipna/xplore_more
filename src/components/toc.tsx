import type { Heading } from "@/lib/content";

/** What's in a post, as one line of links. Plain anchors, no scroll tracking. */
export function Toc({ headings }: { headings: Heading[] }) {
  const top = headings.filter((h) => h.depth === 2);
  if (top.length < 3) return null;
  return (
    <nav aria-label="Contents" className="contents" data-no-print>
      In this post:{" "}
      <ul className="run">
        {top.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`}>{h.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
