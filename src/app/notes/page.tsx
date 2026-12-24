import { Container, NoteList, PageHeader } from "@/components/lists";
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
        <p>Short things I learned, usually the hard way. Smaller than a post.</p>
      </PageHeader>
      {notes.length === 0 ? <p>No notes yet.</p> : null}
      {years.map((y) => (
        <section key={y} aria-labelledby={`n-${y}`}>
          <h2 id={`n-${y}`}>{y}</h2>
          <NoteList notes={notes.filter((n) => year(n.date) === y)} />
        </section>
      ))}
    </Container>
  );
}
