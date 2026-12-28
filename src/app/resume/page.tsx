import { Container, PageHeader, Section } from "@/components/lists";
import { getAbout, period } from "@/lib/about";
import { getPosts } from "@/lib/content";
import { plural, shortDate } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { getContributions, ossStats } from "@/lib/oss";
import { mergedProjects } from "@/lib/projects";
import { githubUrl, site } from "@/site.config";

export const metadata = pageMeta({
  title: "Résumé",
  description: `${site.name}: experience, open-source work, projects and education on one printable page.`,
  path: "/resume",
});

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

export default function ResumePage() {
  const about = getAbout();
  const stats = ossStats();
  const projects = mergedProjects().slice(0, 6);
  const featured = getContributions().filter((c) => c.status === "merged" && c.featured);
  const posts = getPosts().filter((p) => !p.draft).slice(0, 4);

  return (
    <Container section="/resume">
      <PageHeader title={site.name} crumb="Résumé">
        <p>{site.tagline}</p>
        {site.openToWork.show ? <p>{site.openToWork.text}</p> : null}
        <p>
          <a href={site.url}>{bare(site.url)}</a> · <a href={githubUrl()}>{bare(githubUrl())}</a> ·{" "}
          <a href={site.linkedin}>{bare(site.linkedin)}</a>
        </p>
        <p data-no-print>To save this as a PDF, use your browser&apos;s Print command.</p>
      </PageHeader>

      <Section id="r-experience" title="Experience" hue="me">
        <ul className="entries compact">
          {about.experience.map((e) => (
            <li key={`${e.org}-${e.start}`}>
              <strong className="title">
                {e.role}, {e.org}
              </strong>
              <p className="facts">
                <span>{period(e.start, e.end, e.expected)}</span>
                {e.where ? <span>{e.where}</span> : null}
              </p>
              {e.summary ? <p className="about">{e.summary}</p> : null}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="r-open-source" title="Open source" hue="merged">
        <p>
          {plural(stats.merged, "pull request")} merged in {plural(stats.mergedRepos, "project")} I don&apos;t maintain, including{" "}
          {projects.map((p) => p.repo).join(", ")}. Counted from GitHub on {shortDate(stats.asOf)}.
        </p>
        <ul className="entries compact">
          {featured.map((c) => (
            <li key={c.key}>
              <a href={c.url} className="title">
                {c.repo} #{c.number}
              </a>
              <p className="about">{c.summary}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="r-projects" title="Projects" hue="project">
        <ul className="entries compact">
          {about.projects.map((p) => (
            <li key={p.name}>
              <a href={p.code ?? p.url ?? "/projects"} className="title">
                {p.name}
              </a>
              <p className="about">{p.summary}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="r-education" title="Education" hue="me">
        <ul className="entries compact">
          {about.education.map((e) => (
            <li key={e.school}>
              <strong className="title">{e.degree}</strong>
              <p className="facts">
                <span>{e.school}</span>
                <span>{period(e.start, e.end)}</span>
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="r-publications" title="Publications" hue="me">
        <ul className="entries compact">
          {about.publications.map((p) => (
            <li key={p.url}>
              <a href={p.url} className="title">
                {p.title}
              </a>
              <p className="facts">{p.venue}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="r-writing" title="Recent writing" hue="post">
        <ul className="entries compact">
          {posts.map((p) => (
            <li key={p.slug}>
              <a href={p.url} className="title">
                {p.title}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </Container>
  );
}
