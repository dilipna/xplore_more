import Link from "next/link";
import type { ReactNode } from "react";
import { repoUrl, site } from "@/site.config";
import { ArrowLeft, ArrowRight } from "./icons";

export function DraftBanner() {
  return (
    <div role="note" className="mb-8 rounded-lg border border-warn/30 bg-warn-soft px-4 py-3 font-sans text-[0.85rem] text-ink">
      <strong className="font-semibold text-warn">Draft.</strong> Not published: visible only when the site runs with
      SHOW_DRAFTS=1. Drafts live in git-ignored files and never reach the live site.
    </div>
  );
}

export function Neighbours({
  newer,
  older,
  label,
}: {
  newer?: { url: string; title: string };
  older?: { url: string; title: string };
  label: string;
}) {
  if (!newer && !older) return null;
  return (
    <nav aria-label={`More ${label}`} className="mt-12 grid gap-3 sm:grid-cols-2" data-no-print>
      {older ? (
        <Link href={older.url} className="group rounded-lg border border-line p-4 hover:border-line-strong">
          <span className="flex items-center gap-1 font-sans text-[0.75rem] text-muted">
            <ArrowLeft size={13} /> Older
          </span>
          <span className="mt-1 block font-serif text-[1.02rem] font-medium leading-snug text-ink group-hover:text-accent">
            {older.title}
          </span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {newer ? (
        <Link href={newer.url} className="group rounded-lg border border-line p-4 text-right hover:border-line-strong">
          <span className="flex items-center justify-end gap-1 font-sans text-[0.75rem] text-muted">
            Newer <ArrowRight size={13} />
          </span>
          <span className="mt-1 block font-serif text-[1.02rem] font-medium leading-snug text-ink group-hover:text-accent">
            {newer.title}
          </span>
        </Link>
      ) : null}
    </nav>
  );
}

export function ReportIssue({ title, path }: { title: string; path: string }) {
  const url = repoUrl(
    site.sourceRepo,
    `/issues/new?title=${encodeURIComponent(`Correction: ${title}`)}&body=${encodeURIComponent(`Page: ${site.url}${path}\n\nWhat's wrong:\n`)}`,
  );
  return (
    <p className="mt-12 border-t border-line pt-6 font-sans text-[0.85rem] text-muted" data-no-print>
      Spotted a mistake or a number that doesn&apos;t add up?{" "}
      <a href={url} className="text-ink underline underline-offset-2 hover:text-accent">
        Open an issue
      </a>{" "}
      and I&apos;ll fix it in the open.
    </p>
  );
}

export function MetaLine({ children }: { children: ReactNode }) {
  return <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-sans text-[0.85rem] text-muted">{children}</div>;
}

export const Dot = () => <span aria-hidden>·</span>;
