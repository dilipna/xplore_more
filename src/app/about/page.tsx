import { DraftBanner } from "@/components/article";
import { Container, PageHeader, Section } from "@/components/lists";
import { getAbout, period } from "@/lib/about";
import { getPage } from "@/lib/content";
import { loadPageBody } from "@/lib/mdx";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { githubUrl, site } from "@/site.config";

export const metadata = pageMeta({
  title: "About",
  description: `About ${site.name}: experience, education, publications and projects.`,
  path: "/about",
  type: "profile",
});

export default async function AboutPage() {
  const about = getAbout();
  const page = getPage("about");
  const Body = page ? await loadPageBody(page.stem) : null;

  return (
    <Container section="/about">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "ProfilePage",
          mainEntity: {
            ...personJsonLd(),
            alumniOf: about.education.map((e) => ({ "@type": "CollegeOrUniversity", name: e.school })),
          },
        })}
      />
      <PageHeader title="About" />
      {page?.draft ? <DraftBanner /> : null}
      {Body ? (
        <Section id="hello" title="Who I am">
          <div className="body">
            <Body />
          </div>
        </Section>
      ) : null}

      <Section id="experience" title="Experience">
        <ul className="entries">
          {about.experience.map((e) => (
            <li key={`${e.org}-${e.start}`}>
              <strong className="title">{e.role}</strong>
              <p className="facts">
                <span>{e.org}</span>
                <span>{period(e.start, e.end, e.expected)}</span>
                {e.where ? <span>{e.where}</span> : null}
              </p>
              <p className="about">{e.summary}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="education" title="Education">
        <ul className="entries">
          {about.education.map((e) => (
            <li key={e.school}>
              <strong className="title">{e.degree}</strong>
              <p className="facts">
                <span>{e.school}</span>
                <span>{period(e.start, e.end)}</span>
                {e.where ? <span>{e.where}</span> : null}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="projects" title="Projects">
        <ul className="entries">
          {about.projects.map((p) => (
            <li key={p.name}>
              <strong className="title">{p.name}</strong>
              <p className="about">{p.summary}</p>
              {p.url || p.code ? (
                <p className="facts">
                  {p.url ? <a href={p.url}>{p.name} live site</a> : null}
                  {p.code ? <a href={p.code}>{p.name} code</a> : null}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="more">
          My pull requests to other people&apos;s projects are on the <a href="/open-source">open-source page</a>.
        </p>
      </Section>

      <Section id="publications" title="Publications">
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

      <Section id="elsewhere" title="Elsewhere">
        <ul className="chips">
          <li>
            <a href={githubUrl()} rel="me noopener">GitHub</a>
          </li>
          <li>
            <a href={site.linkedin} rel="me noopener">LinkedIn</a>
          </li>
          <li>
            <a href={site.portfolio}>My earlier portfolio site</a>
          </li>
        </ul>
      </Section>
    </Container>
  );
}
