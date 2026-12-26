import { DraftBanner } from "@/components/article";
import { Container, PageHeader, Section } from "@/components/lists";
import { getPage } from "@/lib/content";
import { loadPageBody } from "@/lib/mdx";
import { pageMeta } from "@/lib/meta";
import { listSets, readManifest } from "@/lib/receipts";
import { repoUrl, site } from "@/site.config";

export const metadata = pageMeta({
  title: "Colophon",
  description: "How this site is built: static pages, numbers rendered from their source data, and the checks that run on every change.",
  path: "/colophon",
});

export default async function ColophonPage() {
  const page = getPage("colophon");
  const Body = page ? await loadPageBody(page.stem) : null;
  const sets = listSets().map(readManifest);
  return (
    <Container>
      <PageHeader title="Colophon">
        <p>How this site is built, and the rules it holds itself to.</p>
      </PageHeader>
      <Section id="numbers-come-with-receipts" title="Numbers come with receipts">
        <p>
          Posts never type a headline number by hand. A number with a dotted underline is read at build time from a data
          file vendored into the repo, and it links to the exact line of that file at the commit it came from. If a post
          names a value the data doesn&apos;t hold, the build fails. A test re-hashes every data file against its manifest.
        </p>
        <ul>
          {sets.map((m) => (
            <li key={m.set}>
              {m.repo && m.commit ? (
                <a href={`https://github.com/${m.repo}/tree/${m.commit}`}>
                  {m.repo}@{m.commit.slice(0, 7)}
                </a>
              ) : (
                <a href={m.origin?.url}>{m.origin?.label ?? m.set}</a>
              )}
              : {m.note}
            </li>
          ))}
        </ul>
        <p>
          Pull-request statuses on this site come from GitHub&apos;s API on every deploy, so an open PR can never be shown
          as merged.
        </p>
      </Section>
      <Section id="stack" title="Stack">
        <ul>
          <li>Every page is HTML and CSS, generated at build time. JavaScript loads only on the pages that need it: search, the lab, and posts with an interactive chart.</li>
          <li>Next.js, React and TypeScript do the generating. A build step then removes React from every page that has nothing interactive on it.</li>
          <li>MDX for posts, with KaTeX for math and Shiki for code highlighting, both at build time.</li>
          <li>Source Serif 4 for reading, IBM Plex Sans for everything around it, and JetBrains Mono for code, all served from this site. No font service sees who visits.</li>
          <li>The strip above each post, the numbers on the home page and the shelf of resources are drawn from the same data files at build time. Colours mean the same thing everywhere: blue posts, orange notes, green pull requests, violet reading.</li>
          <li>Charts are hand-written SVG with keyboard support and a table view for every chart.</li>
          <li>Search runs in your browser over a static index.</li>
          <li>Set up to deploy to Vercel from GitHub Actions, only after the checks pass.</li>
        </ul>
      </Section>
      <Section id="checks-on-every-change" title="Checks on every change">
        <ul>
          <li>Type checking, linting and unit tests, including parity tests that run the site&apos;s TypeScript ports against output from the original Python models.</li>
          <li>Accessibility tests (axe) and layout checks at desktop and phone widths in a real browser.</li>
          <li>A privacy scan of the source and the built pages, and a guard that fails if a draft is ever committed.</li>
          <li>A secret scan over the full git history, and a weekly external link check.</li>
        </ul>
      </Section>
      <Section id="source" title="Source">
        {page?.draft ? <DraftBanner /> : null}
        {Body ? (
          <div className="body">
            <Body />
          </div>
        ) : null}

        <p>
          The source is on <a href={repoUrl(site.sourceRepo)}>GitHub</a>, and the code is MIT-licensed.
        </p>
      </Section>
    </Container>
  );
}
