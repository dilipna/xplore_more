import { DraftBanner } from "@/components/article";
import { Container, PageHeader } from "@/components/lists";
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
      <div className="prose">
        <h2>Numbers come with receipts</h2>
        <p>
          Posts never type a headline number by hand. A number with a dotted underline is read at build time from a data
          file vendored into the repo, and it links to the exact line of that file at the commit it came from. If a post
          names a value the data doesn&apos;t hold, the build fails. A test re-hashes every data file against its manifest.
        </p>
        <ul>
          {sets.map((m) => (
            <li key={m.set}>
              <a href={`https://github.com/${m.repo}/tree/${m.commit}`}>
                {m.repo}@{m.commit.slice(0, 7)}
              </a>
              : {m.note}
            </li>
          ))}
        </ul>
        <p>
          Pull-request statuses on this site come from GitHub&apos;s API on every deploy, so an open PR can never be shown
          as merged.
        </p>

        <h2>Stack</h2>
        <ul>
          <li>Next.js (App Router), React and TypeScript in strict mode. Every page is generated at build time.</li>
          <li>MDX for posts, with KaTeX for math and Shiki for code highlighting at build time.</li>
          <li>Tailwind CSS. Source Serif 4 for reading, JetBrains Mono for code and numbers, and the reader&apos;s system font for interface text.</li>
          <li>Charts are hand-written SVG with keyboard support and a table view for every chart.</li>
          <li>Search is a static MiniSearch index, fetched the first time you press ⌘K.</li>
          <li>Hosted on Vercel, deployed from GitHub Actions only after the checks pass.</li>
        </ul>

        <h2>Checks on every change</h2>
        <ul>
          <li>Type checking, linting and unit tests, including parity tests that run the site&apos;s TypeScript ports against output from the original Python models.</li>
          <li>Accessibility tests (axe) and layout checks at desktop and phone widths in a real browser.</li>
          <li>A privacy scan of the source and the built pages, and a guard that fails if a draft is ever committed.</li>
          <li>A secret scan over the full git history, and a weekly external link check.</li>
        </ul>

        {page?.draft ? <DraftBanner /> : null}
        {Body ? <Body /> : null}

        <p>
          The source is on <a href={repoUrl(site.sourceRepo)}>GitHub</a>, and the code is MIT-licensed.
        </p>
      </div>
    </Container>
  );
}
