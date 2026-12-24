import { DraftBanner } from "@/components/article";
import { Container, PageHeader } from "@/components/lists";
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
    <Container>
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
      {Body ? <Body /> : null}

      <h2 id="experience">Experience</h2>
      <ul className="entries">
        {about.experience.map((e) => (
          <li key={`${e.org}-${e.start}`}>
            <strong>{e.role}</strong>, {e.org}
            <br />
            <small>
              {period(e.start, e.end, e.expected)}
              {e.where ? `, ${e.where}` : ""}
            </small>
            <br />
            {e.summary}
          </li>
        ))}
      </ul>

      <h2 id="education">Education</h2>
      <ul className="entries">
        {about.education.map((e) => (
          <li key={e.school}>
            <strong>{e.degree}</strong>, {e.school}
            <br />
            <small>
              {period(e.start, e.end)}
              {e.where ? `, ${e.where}` : ""}
            </small>
          </li>
        ))}
      </ul>

      <h2 id="projects">Projects</h2>
      <ul className="entries">
        {about.projects.map((p) => (
          <li key={p.name}>
            <strong>{p.name}</strong>
            {p.url ? (
              <>
                {", "}
                <a href={p.url}>live site</a>
              </>
            ) : null}
            {p.code ? (
              <>
                {", "}
                <a href={p.code}>code</a>
              </>
            ) : null}
            <br />
            {p.summary}
          </li>
        ))}
      </ul>
      <p>
        My pull requests to other people&apos;s projects are on the <a href="/open-source">open-source page</a>.
      </p>

      <h2 id="publications">Publications</h2>
      <ul>
        {about.publications.map((p) => (
          <li key={p.url}>
            <a href={p.url}>{p.title}</a>, {p.venue}
          </li>
        ))}
      </ul>

      <h2 id="elsewhere">Elsewhere</h2>
      <ul>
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
    </Container>
  );
}
