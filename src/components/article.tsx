import { repoUrl, site } from "@/site.config";

export function DraftBanner() {
  return (
    <p role="note" className="rounded-lg border border-warn bg-warn-soft px-3 py-2">
      <strong>Draft.</strong> Not published: visible only when the site runs with SHOW_DRAFTS=1. Drafts live in git-ignored
      files and never reach the live site.
    </p>
  );
}

type Neighbour = { url: string; title: string };

export function Neighbours({ newer, older, label }: { newer?: Neighbour; older?: Neighbour; label: string }) {
  if (!newer && !older) return null;
  return (
    <nav aria-label={`More ${label}`} data-no-print>
      <ul className="cards">
        {newer ? (
          <li>
            <small>Newer</small>
            <br />
            <a href={newer.url} className="title">
              {newer.title}
            </a>
          </li>
        ) : null}
        {older ? (
          <li>
            <small>Older</small>
            <br />
            <a href={older.url} className="title">
              {older.title}
            </a>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

export function ReportIssue({ title, path }: { title: string; path: string }) {
  const url = repoUrl(
    site.sourceRepo,
    `/issues/new?title=${encodeURIComponent(`Correction: ${title}`)}&body=${encodeURIComponent(`Page: ${site.url}${path}\n\nWhat's wrong:\n`)}`,
  );
  return (
    <p data-no-print>
      Spotted a mistake or a number that doesn&apos;t add up? <a href={url}>Open an issue</a> and I&apos;ll fix it in the open.
    </p>
  );
}
