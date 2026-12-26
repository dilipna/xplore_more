import { Drawing } from "@/components/drawing";
import { Container, PageHeader, ResourceList, Section } from "@/components/lists";
import { getTopics } from "@/lib/content";
import { KIND_COLORS, shelf } from "@/lib/drawings";
import { plural } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getResources, KINDS, type Resource } from "@/lib/resources";
import { repoUrl, site } from "@/site.config";

export const metadata = pageMeta({
  title: "Resources",
  description: "Papers, docs, code, books and essays on LLM inference, retrieval, evaluation and the tools around them, each with a line on what it's good for.",
  path: "/resources",
});

const KIND_NAMES: Record<Resource["kind"], [string, string]> = {
  paper: ["paper", "papers"],
  article: ["article", "articles"],
  docs: ["set of docs", "sets of docs"],
  code: ["code repository", "code repositories"],
  book: ["book", "books"],
  course: ["course", "courses"],
  talk: ["talk", "talks"],
  blog: ["blog", "blogs"],
};

export default function ResourcesPage() {
  const all = getResources();
  const kinds = KINDS.map((k) => [k, all.filter((r) => r.kind === k).length] as const).filter(([, n]) => n);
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
      <Drawing data={shelf()} caption={false} />
      <p className="shelf-key">
        One spine for each, standing taller for a longer title:{" "}
        {kinds.map(([kind, n], i) => (
          <span key={kind}>
            {i ? ", " : ""}
            <b style={{ color: KIND_COLORS[kind] }}>
              {n} {KIND_NAMES[kind][n === 1 ? 0 : 1]}
            </b>
          </span>
        ))}
        .
      </p>
      <nav aria-label="Topics on this page" className="mt-8">
        <ul className="run">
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
