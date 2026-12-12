import { Container, EmptyState, NoteItem, PageHeader } from "@/components/lists";
import { getNotes } from "@/lib/content";
import { year } from "@/lib/format";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Notes",
  description: "Short notes on things I learned the hard way: tooling edges, small bugs, and what a number really meant.",
  path: "/notes",
});

export default function NotesIndex() {
  const notes = getNotes();
  const years = [...new Set(notes.map((n) => year(n.date)))];
  return (
    <Container>
      <PageHeader title="Notes">
        <p>Short things I learned, usually the hard way. Smaller than a post, written the day it happened.</p>
      </PageHeader>
      {notes.length === 0 ? <EmptyState>No notes yet.</EmptyState> : null}
      {years.map((y) => (
        <section key={y} aria-labelledby={`n-${y}`} className="mb-10">
          <h2 id={`n-${y}`} className="eyebrow border-b border-line pb-2">
            {y}
          </h2>
          <div className="divide-y divide-line">
            {notes
              .filter((n) => year(n.date) === y)
              .map((n) => (
                <NoteItem key={n.slug} note={n} />
              ))}
          </div>
        </section>
      ))}
    </Container>
  );
}
