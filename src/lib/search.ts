// Builds the static search index served at /search.json. Only the
// /search page fetches it.

import { getNotes, getPosts, getTopics, tagCounts } from "./content";
import { getContributions } from "./oss";
import { getResources } from "./resources";

export type SearchDoc = {
  id: string;
  type: "post" | "note" | "pr" | "resource" | "topic" | "page";
  title: string;
  summary: string;
  url: string;
  tags: string;
  headings: string;
  /** The words in a post or note, so a search finds what it says and not only its title. */
  body?: string;
  date?: string;
  meta?: string;
};

const PAGES: SearchDoc[] = [
  { id: "page:home", type: "page", title: "Home", summary: "Latest writing, notes and merged pull requests.", url: "/", tags: "", headings: "" },
  { id: "page:blog", type: "page", title: "Writing", summary: "All posts, by year.", url: "/blog", tags: "", headings: "" },
  { id: "page:lab", type: "page", title: "Lab", summary: "Interactive explainers: KV cache sizing, prefix caching, a scheduler under memory pressure, a serving sweep.", url: "/lab", tags: "interactive simulator calculator", headings: "" },
  { id: "page:notes", type: "page", title: "Notes", summary: "Short things I learned.", url: "/notes", tags: "til", headings: "" },
  { id: "page:timeline", type: "page", title: "Timeline", summary: "Everything in date order.", url: "/timeline", tags: "archive history", headings: "" },
  { id: "page:resources", type: "page", title: "Resources", summary: "Papers, docs, code, books and essays by topic.", url: "/resources", tags: "library reading list links bookmarks", headings: "" },
  { id: "page:oss", type: "page", title: "Open source", summary: "Every pull request I've opened in projects I don't maintain.", url: "/open-source", tags: "github pr contributions", headings: "" },
  { id: "page:projects", type: "page", title: "Projects", summary: "What I'm building, read from GitHub.", url: "/projects", tags: "repositories code github", headings: "" },
  { id: "page:resume", type: "page", title: "Résumé", summary: "Experience, open-source work, projects and education on one printable page.", url: "/resume", tags: "resume cv hire", headings: "" },
  { id: "page:now", type: "page", title: "Now", summary: "What I'm working on and learning this month.", url: "/now", tags: "learning", headings: "" },
  { id: "page:about", type: "page", title: "About", summary: "Experience, education and publications.", url: "/about", tags: "experience education", headings: "" },
  { id: "page:topics", type: "page", title: "Topics", summary: "Posts, notes and PRs by topic.", url: "/topics", tags: "tags", headings: "" },
  { id: "page:colophon", type: "page", title: "Colophon", summary: "How this site is built.", url: "/colophon", tags: "stack", headings: "" },
];

export function buildSearchDocs(): SearchDoc[] {
  const topics = getTopics();
  const label = new Map(topics.map((t) => [t.slug, t.label]));
  const tagText = (tags: string[]) => tags.map((t) => `${t} ${label.get(t) ?? ""}`).join(" ");
  const counts = tagCounts();

  return [
    ...getPosts().map((p) => ({
      id: `post:${p.slug}`,
      type: "post" as const,
      title: p.title,
      summary: p.summary,
      url: p.url,
      tags: tagText(p.tags),
      headings: p.headings.map((h) => h.text).join(" · "),
      body: p.terms,
      date: p.date,
      meta: `${p.readingMinutes} min read`,
    })),
    ...getNotes().map((n) => ({
      id: `note:${n.slug}`,
      type: "note" as const,
      title: n.title,
      summary: n.summary,
      url: n.url,
      tags: tagText(n.tags),
      headings: "",
      body: n.terms,
      date: n.date,
    })),
    ...getContributions().map((c) => ({
      id: `pr:${c.key}`,
      type: "pr" as const,
      title: c.title,
      summary: c.summary,
      url: `/open-source#${c.anchor}`,
      tags: `${tagText(c.areas)} ${c.repo} ${c.status}`,
      headings: "",
      date: c.date,
      meta: `${c.repo}#${c.number}, ${c.status}`,
    })),
    ...getResources().map((r) => ({
      id: `resource:${r.id}`,
      type: "resource" as const,
      title: r.title,
      summary: r.why,
      url: r.url,
      tags: tagText(r.topics),
      headings: "",
      meta: `${r.kind}, ${r.by}`,
    })),
    ...topics
      .filter((t) => (counts.get(t.slug) ?? 0) > 0 || getContributions().some((c) => c.areas.includes(t.slug)))
      .map((t) => ({
        id: `topic:${t.slug}`,
        type: "topic" as const,
        title: t.label,
        summary: t.description,
        url: `/topics/${t.slug}`,
        tags: t.slug,
        headings: "",
      })),
    ...PAGES,
  ];
}
