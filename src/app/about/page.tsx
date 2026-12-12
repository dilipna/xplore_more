import Link from "next/link";
import { DraftBanner } from "@/components/article";
import { ArrowUpRight } from "@/components/icons";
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

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="eyebrow border-b border-line pb-2">
        {title}
      </h2>
      {children}
    </section>
  );
}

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
      {site.openToWork.show ? (
        <p className="-mt-2 mb-8 rounded-lg border border-accent/25 bg-accent-soft px-4 py-3 font-sans text-[0.92rem] leading-relaxed text-ink">
          {site.openToWork.text}
        </p>
      ) : null}
      {page?.draft ? <DraftBanner /> : null}
      {Body ? (
        <div className="prose">
          <Body />
        </div>
      ) : null}

      <Section id="experience" title="Experience">
        <ol className="divide-y divide-line">
          {about.experience.map((e) => (
            <li key={`${e.org}-${e.start}`} className="py-4 sm:grid sm:grid-cols-[9.5rem_1fr] sm:gap-6">
              <p className="font-mono text-[0.78rem] text-muted tnum sm:pt-1">{period(e.start, e.end, e.expected)}</p>
              <div>
                <h3 className="font-serif text-[1.08rem] font-semibold leading-snug text-ink">{e.role}</h3>
                <p className="font-sans text-[0.88rem] text-muted">
                  {e.org}
                  {e.where ? ` · ${e.where}` : ""}
                </p>
                {e.summary ? <p className="mt-1.5 font-serif text-[1rem] leading-relaxed text-ink">{e.summary}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="education" title="Education">
        <ol className="divide-y divide-line">
          {about.education.map((e) => (
            <li key={e.school} className="py-4 sm:grid sm:grid-cols-[9.5rem_1fr] sm:gap-6">
              <p className="font-mono text-[0.78rem] text-muted tnum sm:pt-1">{period(e.start, e.end)}</p>
              <div>
                <h3 className="font-serif text-[1.08rem] font-semibold leading-snug text-ink">{e.degree}</h3>
                <p className="font-sans text-[0.88rem] text-muted">
                  {e.school}
                  {e.where ? ` · ${e.where}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="open-source" title="Open source">
        <p className="mt-4 font-serif text-[1.02rem] leading-relaxed text-ink">
          Most of what I&apos;ve learned this year came from fixing bugs in other people&apos;s projects.{" "}
          <Link href="/open-source" className="link">
            The full list is here
          </Link>
          , with status straight from GitHub.
        </p>
      </Section>

      <Section id="publications" title="Publications">
        <ul className="divide-y divide-line">
          {about.publications.map((p) => (
            <li key={p.url} className="py-3">
              <a href={p.url} className="group font-serif text-[1.02rem] font-medium leading-snug text-ink hover:text-accent">
                {p.title}
                <ArrowUpRight size={13} className="ml-1 inline text-muted" />
              </a>
              <p className="font-sans text-[0.85rem] text-muted">{p.venue}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="projects" title="Projects">
        <ul className="divide-y divide-line">
          {about.projects.map((p) => (
            <li key={p.name} className="py-3">
              <h3 className="font-serif text-[1.05rem] font-semibold text-ink">{p.name}</h3>
              <p className="mt-0.5 font-serif text-[1rem] leading-relaxed text-muted">{p.summary}</p>
              <p className="mt-1 flex gap-4 font-sans text-[0.82rem]">
                {p.url ? (
                  <a href={p.url} className="text-accent underline underline-offset-2">
                    Live
                  </a>
                ) : null}
                {p.code ? (
                  <a href={p.code} className="text-accent underline underline-offset-2">
                    Code
                  </a>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="elsewhere" title="Elsewhere">
        <ul className="mt-3 space-y-1.5 font-sans text-[0.92rem]">
          <li>
            <a href={githubUrl()} rel="me noopener" className="link">
              GitHub
            </a>
          </li>
          <li>
            <a href={site.linkedin} rel="me noopener" className="link">
              LinkedIn
            </a>
          </li>
          <li>
            <a href={site.portfolio} className="link">
              My earlier portfolio site
            </a>
          </li>
        </ul>
      </Section>
    </Container>
  );
}
