import { Container, PageHeader, Section } from "@/components/lists";
import { ProjectList } from "@/components/projects";
import { shortDate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getProjects, getRepoData } from "@/lib/projects";
import { githubUrl } from "@/site.config";

export const metadata = pageMeta({
  title: "Projects",
  description: "What I'm building: my public repositories and when I worked on them, read from GitHub.",
  path: "/projects",
});

export default function ProjectsPage() {
  const { main, more } = getProjects();
  const asOf = getRepoData().generated_at.slice(0, 10);
  return (
    <Container section="/projects">
      <PageHeader title="Projects">
        <p>
          My own public repositories, read from <a href={githubUrl()}>GitHub</a> on {shortDate(asOf)}. Each row of bars is half a
          year of my commits, week by week, on a square-root scale shared by all of them.
        </p>
      </PageHeader>
      <Section id="main-projects" title="Main projects" hue="project">
        <ProjectList projects={main} />
      </Section>
      {more.length ? (
        <Section id="more" title="Everything else" hue="project" aside={<p>Most recently pushed first.</p>}>
          <ProjectList projects={more} />
        </Section>
      ) : null}
    </Container>
  );
}
