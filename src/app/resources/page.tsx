import { Container, PageHeader, ResourceList, Section } from "@/components/lists";
import { getTopics } from "@/lib/content";
import { plural } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getResources } from "@/lib/resources";
import { repoUrl, site } from "@/site.config";

export const metadata = pageMeta({
  title: "Resources",
  description: "Papers, docs, code, books and essays on LLM inference, retrieval, evaluation and the tools around them, each with a line on what it's good for.",
  path: "/resources",
});

export default function ResourcesPage() {
  const all = getResources();
  const groups = getTopics()
    .map((t) => ({ id: t.slug, label: t.label, items: all.filter((r) => r.topics[0] === t.slug) }))
    .filter((g) => g.items.length);
  const blogs = all.filter((r) => !r.topics.length);
  if (blogs.length) groups.push({ id: "blogs", label: "Blogs", items: blogs });

  return (
    <Container section="/resources">
      <PageHeader title="Resources">
        <p>
          {all.length} papers, docs, repositories, books and essays on the subjects I write about, each with a line on what
          it&apos;s good for. If a link is broken or something obvious is missing,{" "}
          <a href={repoUrl(site.sourceRepo, "/issues/new?title=Resources")}>open an issue</a>.
        </p>
      </PageHeader>
      <nav aria-label="Topics on this page" className="mb-10">
        <ul className="chips">
          {groups.map((g) => (
            <li key={g.id}>
              <a href={`#${g.id}`}>
                {g.label}
                <span className="n">{g.items.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {groups.map((g) => (
        <Section key={g.id} id={g.id} title={g.label} aside={<p>{plural(g.items.length, "item")}</p>}>
          <ResourceList items={g.items} />
        </Section>
      ))}
    </Container>
  );
}
