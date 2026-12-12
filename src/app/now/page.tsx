import { DraftBanner } from "@/components/article";
import { Container, EmptyState, PageHeader } from "@/components/lists";
import { getNowEntries } from "@/lib/content";
import { monthYear } from "@/lib/format";
import { loadNowBody } from "@/lib/mdx";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Now",
  description: "What I'm working on and learning this month, with older months kept below as a learning log.",
  path: "/now",
});

export default async function NowPage() {
  const entries = getNowEntries();
  const bodies = await Promise.all(entries.map((e) => loadNowBody(e.stem)));
  const [latest, ...older] = entries;
  const LatestBody = bodies[0];
  return (
    <Container>
      <PageHeader title="Now" eyebrow={latest ? monthYear(latest.month) : undefined}>
        <p>What I&apos;m working on and learning this month. Older months stay below, so this doubles as a learning log.</p>
      </PageHeader>
      {latest && LatestBody ? (
        <section aria-label={monthYear(latest.month)}>
          {latest.draft ? <DraftBanner /> : null}
          <div className="prose">
            <LatestBody />
          </div>
        </section>
      ) : (
        <EmptyState>Nothing here yet.</EmptyState>
      )}
      {older.length ? (
        <section aria-labelledby="archive" className="mt-16">
          <h2 id="archive" className="eyebrow border-b border-line pb-2">
            Earlier
          </h2>
          {older.map((e, i) => {
            const Body = bodies[i + 1]!;
            return (
              <details key={e.month} id={e.month} className="border-b border-line py-4">
                <summary className="cursor-pointer font-serif text-[1.15rem] font-semibold text-ink">{monthYear(e.month)}</summary>
                <div className="prose mt-4">
                  <Body />
                </div>
              </details>
            );
          })}
        </section>
      ) : null}
    </Container>
  );
}
