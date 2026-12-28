// The content index: reads MDX frontmatter, validates it, and derives reading time and the
// table of contents. Bad frontmatter or an unknown tag throws, which fails the build.
//
// Drafts live in git-ignored paths (content/blog/<slug>.draft/, content/**/<name>.draft.mdx)
// and are only indexed when SHOW_DRAFTS=1, so unapproved text can never reach the live site.

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import GithubSlugger from "github-slugger";
import YAML from "yaml";
import { z } from "zod";

export const CONTENT_DIR = path.join(process.cwd(), "content");
export const showDrafts = () => process.env.SHOW_DRAFTS === "1";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WORDS_PER_MINUTE = 230;
const CODE_LINES_PER_MINUTE = 40;

// ---------------------------------------------------------------------------------------
// schemas

const isoDate = z.union([z.date(), z.string()]).transform((v, ctx) => {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) {
      ctx.addIssue({ code: "custom", message: "invalid date" });
      return z.NEVER;
    }
    return v.toISOString().slice(0, 10);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    ctx.addIssue({ code: "custom", message: "expected a YYYY-MM-DD date" });
    return z.NEVER;
  }
  return v;
});

export const PostFrontmatter = z
  .object({
    title: z.string().min(1).max(140),
    summary: z.string().min(20).max(320),
    date: isoDate,
    updated: isoDate.optional(),
    tags: z.array(z.string()).min(1).max(5),
    series: z.string().min(1).optional(),
    canonical: z.url().optional(),
    featured: z.boolean().optional(),
    /** Orders posts published on the same day; lower comes first. */
    rank: z.number().int().min(1).optional(),
    /** Reading order inside a series. */
    part: z.number().int().min(1).optional(),
    /** Ids from content/resources.yaml, listed under the post as further reading. */
    resources: z.array(z.string()).default([]),
  })
  .strict();

export const NoteFrontmatter = z
  .object({
    title: z.string().min(1).max(140),
    date: isoDate,
    tags: z.array(z.string()).min(1).max(4),
    summary: z.string().min(10).max(320).optional(),
    /** The number or characters the note is about, shown large beside it. */
    mark: z.string().min(1).max(8).optional(),
    resources: z.array(z.string()).default([]),
  })
  .strict();

const NowFrontmatter = z.object({ summary: z.string().optional() }).strict();

const TopicsSchema = z.record(
  z.string().regex(SLUG),
  z.object({ label: z.string().min(1), description: z.string().min(1) }).strict(),
);

// ---------------------------------------------------------------------------------------
// types

export type Heading = { depth: 2 | 3; text: string; id: string };

type Analysis = { headings: Heading[]; words: number; readingMinutes: number; excerpt: string; /** Each distinct word of the prose once, for search. */ terms: string };

export type Post = Analysis & {
  kind: "post";
  slug: string;
  /** Folder name under content/blog, e.g. "my-post" or "my-post.draft". */
  dir: string;
  draft: boolean;
  url: string;
  title: string;
  summary: string;
  date: string;
  updated?: string;
  tags: string[];
  series?: string;
  canonical?: string;
  featured: boolean;
  rank?: number;
  part?: number;
  resources: string[];
};

export type Note = Analysis & {
  kind: "note";
  slug: string;
  /** File stem under content/notes, e.g. "my-note" or "my-note.draft". */
  stem: string;
  draft: boolean;
  url: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  mark?: string;
  resources: string[];
};

export type NowEntry = Analysis & {
  month: string;
  stem: string;
  draft: boolean;
  summary?: string;
};

export type Topic = { slug: string; label: string; description: string };

// ---------------------------------------------------------------------------------------
// markdown analysis (shared with tests)

/** Text a heading renders to, as rehype-slug sees it, from its markdown source. */
export function headingText(md: string): string {
  return md
    .replace(/\s+#+\s*$/, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|[^\w])__(.+?)__(?=[^\w]|$)/g, "$1$2")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/(^|[^\w])_(.+?)_(?=[^\w]|$)/g, "$1$2")
    .replace(/\\([\\`*_{}[\]()#+\-.!<>])/g, "$1")
    .trim();
}

function stripForWords(line: string): string {
  return line
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_>#|~-]/g, " ")
    .replace(/\$[^$]*\$/g, " x ");
}

export function analyze(body: string, file = "(inline)"): Analysis {
  const slugger = new GithubSlugger();
  const headings: Heading[] = [];
  let words = 0;
  const terms = new Set<string>();
  let codeLines = 0;
  let fence: string | null = null;
  let excerpt = "";
  let paragraph: string[] = [];
  let jsxDepth = 0; // inside a multi-line component block such as <TLDR>...</TLDR>

  const flushParagraph = () => {
    if (!excerpt && paragraph.length) excerpt = paragraph.join(" ").replace(/\s+/g, " ").trim();
    paragraph = [];
  };

  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (fenceMatch && fenceMatch[1]!.startsWith(fence)) fence = null;
      else codeLines++;
      continue;
    }
    if (fenceMatch) {
      flushParagraph();
      fence = fenceMatch[1]!;
      continue;
    }
    if (/^\s*(import|export)\s/.test(line)) continue;
    if (/^\$\$/.test(line.trim())) continue;

    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      flushParagraph();
      if (h[2]!.includes("<")) {
        throw new Error(`${file}: components or HTML in a heading break TOC anchors: "${h[2]}"`);
      }
      const text = headingText(h[2]!);
      headings.push({ depth: h[1]!.length as 2 | 3, text, id: slugger.slug(text) });
      words += text.split(/\s+/).filter(Boolean).length;
      continue;
    }
    if (/^#\s/.test(line)) {
      throw new Error(`${file}: use ## and ### in content; the page title is the only h1`);
    }

    const t = line.trim();
    if (/^<[A-Z][\w.]*(\s[^>]*)?(?<!\/)>$/.test(t) && !/<\/[A-Z]/.test(t)) jsxDepth++;
    else if (/^<\/[A-Z][\w.]*>$/.test(t)) jsxDepth = Math.max(0, jsxDepth - 1);
    const stripped = stripForWords(line).trim();
    if (!stripped) {
      flushParagraph();
      continue;
    }
    const found = stripped.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
    words += found.length;
    for (const w of found) terms.add(w.toLowerCase());
    // The excerpt is the first plain paragraph: not a component, table, quote or list.
    if (jsxDepth > 0 || /^([<{|>!]|[-*+]\s|\d+\.\s)/.test(t)) flushParagraph();
    else paragraph.push(stripped);
  }
  flushParagraph();

  const minutes = words / WORDS_PER_MINUTE + codeLines / CODE_LINES_PER_MINUTE;
  return { headings, words, readingMinutes: Math.max(1, Math.round(minutes)), excerpt, terms: [...terms].join(" ") };
}

// ---------------------------------------------------------------------------------------
// loading

function readFile(file: string) {
  return fs.readFileSync(file, "utf8");
}

function issues(file: string, error: z.ZodError): Error {
  const detail = error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
  return new Error(`Invalid frontmatter in ${path.relative(process.cwd(), file)}:\n${detail}`);
}

export const getTopics = cache((): Topic[] => {
  const parsed = TopicsSchema.parse(YAML.parse(readFile(path.join(CONTENT_DIR, "topics.yaml"))));
  return Object.entries(parsed).map(([slug, t]) => ({ slug, ...t }));
});

export function topicMap(): Map<string, Topic> {
  return new Map(getTopics().map((t) => [t.slug, t]));
}

function checkTags(file: string, tags: string[]) {
  const known = topicMap();
  const unknown = tags.filter((t) => !known.has(t));
  if (unknown.length) {
    throw new Error(
      `${path.relative(process.cwd(), file)}: unknown tag(s) ${unknown.join(", ")}. Add them to content/topics.yaml first.`,
    );
  }
}

/** Lists `<name>` entries in a folder, applying the draft rules. Draft wins in draft mode. */
function listEntries(dir: string, kind: "dir" | "file"): Array<{ name: string; slug: string; draft: boolean }> {
  if (!fs.existsSync(dir)) return [];
  const suffix = kind === "dir" ? /\.draft$/ : /\.draft\.mdx$/;
  const plain = kind === "dir" ? /$/ : /\.mdx$/;
  const found = new Map<string, { name: string; slug: string; draft: boolean }>();
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    // "_" and "." names are reserved (e.g. _empty.mdx keeps the bundler's import context non-empty).
    if (e.name.startsWith("_") || e.name.startsWith(".")) continue;
    if (kind === "dir" ? !e.isDirectory() : !e.isFile() || !e.name.endsWith(".mdx")) continue;
    const draft = suffix.test(e.name);
    if (draft && !showDrafts()) continue;
    const slug = draft ? e.name.replace(suffix, "") : e.name.replace(plain, "");
    if (!SLUG.test(slug)) throw new Error(`${path.join(dir, e.name)}: "${slug}" is not a valid slug (a-z, 0-9, hyphens)`);
    const prev = found.get(slug);
    if (prev && prev.draft === draft) throw new Error(`duplicate slug "${slug}" in ${dir}`);
    if (!prev || draft) found.set(slug, { name: e.name, slug, draft });
  }
  return [...found.values()];
}

export const getPosts = cache((): Post[] => {
  const root = path.join(CONTENT_DIR, "blog");
  const posts = listEntries(root, "dir").map(({ name, slug, draft }): Post => {
    const file = path.join(root, name, "index.mdx");
    if (!fs.existsSync(file)) throw new Error(`${path.join(root, name)} has no index.mdx`);
    const { data, content } = matter(readFile(file));
    const fm = PostFrontmatter.safeParse(data);
    if (!fm.success) throw issues(file, fm.error);
    checkTags(file, fm.data.tags);
    return {
      kind: "post",
      slug,
      dir: name,
      draft,
      url: `/blog/${slug}`,
      ...fm.data,
      featured: fm.data.featured ?? false,
      ...analyze(content, file),
    };
  });
  return posts.sort(
    (a, b) => b.date.localeCompare(a.date) || (a.rank ?? 99) - (b.rank ?? 99) || a.title.localeCompare(b.title),
  );
});

export const getNotes = cache((): Note[] => {
  const root = path.join(CONTENT_DIR, "notes");
  const notes = listEntries(root, "file").map(({ name, slug, draft }): Note => {
    const file = path.join(root, name);
    const { data, content } = matter(readFile(file));
    const fm = NoteFrontmatter.safeParse(data);
    if (!fm.success) throw issues(file, fm.error);
    checkTags(file, fm.data.tags);
    const a = analyze(content, file);
    return {
      kind: "note",
      slug,
      stem: name.replace(/\.mdx$/, ""),
      draft,
      url: `/notes/${slug}`,
      ...fm.data,
      summary: fm.data.summary ?? truncate(a.excerpt, 200),
      ...a,
    };
  });
  return notes.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
});

export const getNowEntries = cache((): NowEntry[] => {
  const root = path.join(CONTENT_DIR, "now");
  const entries = listEntries(root, "file")
    .map(({ name, slug, draft }): NowEntry => {
      const file = path.join(root, name);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(slug)) throw new Error(`${file}: now entries are named YYYY-MM.mdx`);
      const { data, content } = matter(readFile(file));
      const fm = NowFrontmatter.safeParse(data ?? {});
      if (!fm.success) throw issues(file, fm.error);
      return { month: slug, stem: name.replace(/\.mdx$/, ""), draft, summary: fm.data.summary, ...analyze(content, file) };
    });
  return entries.sort((a, b) => b.month.localeCompare(a.month));
});

/** A prose page (about, colophon). Null when neither a published nor a visible draft exists. */
export const getPage = cache((name: string): { stem: string; draft: boolean } | null => {
  const entry = listEntries(path.join(CONTENT_DIR, "pages"), "file").find((e) => e.slug === name);
  return entry ? { stem: entry.name.replace(/\.mdx$/, ""), draft: entry.draft } : null;
});

// ---------------------------------------------------------------------------------------
// relationships

export function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return `${cut.slice(0, cut.lastIndexOf(" ") > n * 0.6 ? cut.lastIndexOf(" ") : n).replace(/[,.;:]$/, "")}…`;
}

export function getPost(slug: string): Post | undefined {
  return getPosts().find((p) => p.slug === slug);
}

export function getNote(slug: string): Note | undefined {
  return getNotes().find((n) => n.slug === slug);
}

/** Older and newer neighbours in date order. */
export function adjacent<T extends { slug: string }>(items: T[], slug: string): { newer?: T; older?: T } {
  const i = items.findIndex((x) => x.slug === slug);
  if (i < 0) return {};
  return { newer: items[i - 1], older: items[i + 1] };
}

export function seriesOf(post: Post): Post[] {
  if (!post.series) return [];
  return getPosts()
    .filter((p) => p.series === post.series)
    .sort((a, b) => (a.part ?? 99) - (b.part ?? 99) || a.date.localeCompare(b.date));
}

export function relatedPosts(post: Post, limit = 3): Post[] {
  return getPosts()
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({ p, score: p.tags.filter((t) => post.tags.includes(t)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.p.date.localeCompare(a.p.date))
    .slice(0, limit)
    .map((x) => x.p);
}

export function tagCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of [...getPosts(), ...getNotes()]) {
    for (const t of item.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}
