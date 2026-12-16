import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
import { Container, EmptyState, NoteItem, PostItem, PrRow, SectionHeading } from "@/components/lists";
import { getNotes, getNowEntries, getPosts } from "@/lib/content";
import { monthYear, shortDate, shortMonthYear } from "@/lib/format";
import { jsonLd, pageMeta, personJsonLd } from "@/lib/meta";
import { getContributions, ossStats } from "@/lib/oss";
import { githubUrl, site } from "@/site.config";

export const metadata = pageMeta({ path: "/" });

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-1 py-4 sm:px-2">
      <p className="font-sans text-[1.9rem] font-semibold leading-none text-ink sm:text-[2.2rem]">{value}</p>
      <p className="mt-1.5 font-sans text-[0.8rem] leading-snug text-muted">{label}</p>
    </div>
  );
}

export default function HomePage() {
  const posts = getPosts();
  const latest = posts.slice(0, 5); // newest first; a mixed order reads as a mistake
  const notes = getNotes().slice(0, 4);
  const merged = getContributions()
    .filter((c) => c.status === "merged")
    .slice(0, 5);
  const stats = ossStats();
  const now = getNowEntries()[0];

  return (
    <Container>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ ...personJsonLd(), description: site.description })} />

      <section className="pb-10 pt-14 sm:pb-12 sm:pt-20">
        <h1 className="max-w-[38rem] font-serif text-[2.3rem] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[3rem]">
          {site.tagline}
        </h1>
        <p className="mt-5 max-w-[38rem] font-serif text-[1.18rem] leading-relaxed text-muted">{site.intro}</p>
        {site.openToWork.show ? (
          <p className="mt-6 flex max-w-[38rem] items-start gap-2.5 font-sans text-[0.92rem] leading-relaxed text-ink">
            <span aria-hidden className="relative mt-[0.45rem] flex size-2 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-40 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            {site.openToWork.text}
          </p>
        ) : null}
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 font-sans text-[0.9rem]">
          <li>
            <a href={githubUrl()} rel="me noopener" className="inline-flex items-center gap-1 text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
              GitHub <ArrowUpRight size={13} className="text-muted" />
            </a>
          </li>
          <li>
            <a href={site.linkedin} rel="me noopener" className="inline-flex items-center gap-1 text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
              LinkedIn <ArrowUpRight size={13} className="text-muted" />
            </a>
          </li>
          <li>
            <Link href="/about" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
              About me
            </Link>
          </li>
          <li>
            <a href="/rss.xml" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
              RSS
            </a>
          </li>
        </ul>
      </section>

      <section aria-labelledby="track-record" className="mb-14">
        <h2 id="track-record" className="sr-only">
          Open-source track record
        </h2>
        <div className="grid grid-cols-3 divide-x divide-line border-y border-line">
          <Stat value={stats.merged} label="pull requests merged in projects I don't maintain" />
          <Stat value={stats.mergedRepos} label="outside repositories" />
          <Stat value={stats.open} label="more in review" />
        </div>
        <p className="mt-2 font-sans text-[0.75rem] text-faint">
          {stats.firstMerged ? `Since ${shortMonthYear(stats.firstMerged)}. ` : ""}Counted from GitHub on {shortDate(stats.asOf)}.{" "}
          <Link href="/open-source" className="text-muted underline underline-offset-2 hover:text-ink">
            See every one
          </Link>
        </p>
      </section>

      <section aria-labelledby="writing" className="mb-14">
        <SectionHeading id="writing" title="Writing" href="/blog" linkLabel="All posts" />
        {latest.length ? (
          <div className="divide-y divide-line">
            {latest.map((p) => (
              <PostItem key={p.slug} post={p} />
            ))}
          </div>
        ) : (
          <EmptyState>The first posts are being written.</EmptyState>
        )}
      </section>

      <section aria-labelledby="merged" className="mb-14">
        <SectionHeading id="merged" title="Recently merged" href="/open-source" linkLabel="Open source" />
        <div className="divide-y divide-line">
          {merged.map((c) => (
            <PrRow key={c.key} c={c} showSummary={false} />
          ))}
        </div>
      </section>

      {notes.length ? (
        <section aria-labelledby="notes" className="mb-14">
          <SectionHeading id="notes" title="Notes" href="/notes" linkLabel="All notes" />
          <div className="divide-y divide-line">
            {notes.map((n) => (
              <NoteItem key={n.slug} note={n} />
            ))}
          </div>
        </section>
      ) : null}

      {now ? (
        <section aria-labelledby="now" className="mb-6">
          <SectionHeading id="now" title={`Now · ${monthYear(now.month)}`} href="/now" linkLabel="What I'm doing now" />
          <p className="mt-3 font-serif text-[1.05rem] leading-relaxed text-muted">{now.summary ?? now.excerpt}</p>
        </section>
      ) : null}
    </Container>
  );
}
