import { DraftBanner } from "@/components/article";
import { Container, PageHeader, Section } from "@/components/lists";
import { Lately } from "@/components/projects";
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
      <PageHeader title={latest ? `Now, ${monthYear(latest.month)}` : "Now"}>
        <p>What I&apos;m working on and learning this month. Older months stay below, so this doubles as a learning log.</p>
      </PageHeader>
      {latest?.draft ? <DraftBanner /> : null}
      {latest && LatestBody ? (
        <Section id={latest.month} title="This month">
          <div className="body">
            <LatestBody />
          </div>
        </Section>
      ) : (
        <p>Nothing here yet.</p>
      )}
      <Section id="lately" title="Lately" hue="project" aside={<p>Updated from GitHub by itself.</p>}>
        <Lately />
      </Section>
      {older.map((e, i) => {
        const Body = bodies[i + 1]!;
        return (
          <Section key={e.month} id={e.month} title={monthYear(e.month)}>
            <div className="body">
              <Body />
            </div>
          </Section>
        );
      })}
    </Container>
  );
}
