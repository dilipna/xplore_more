import fs from "node:fs";
import path from "node:path";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import matter from "gray-matter";
import rehypeSlug from "rehype-slug";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { afterEach, describe, expect, it } from "vitest";
import { NoteFrontmatter, PostFrontmatter, analyze, getNotes, getPosts, headingText } from "@/lib/content";

// Every component a post may use, stubbed: these tests are about headings, not rendering.
const stub = () => null;
const STUBS = Object.fromEntries(
  [
    "Metric", "Range", "Count", "Src", "OssCount", "OssStat", "PR", "Caveat", "Note", "TLDR", "Figure",
    "SearchEvalChart", "QueryTypeTable", "StallGapChart", "RouterLagSimulator", "ScoreTimelineChart",
    "WireTable", "RrfPlayground", "KvCalculatorFigure", "PrefixCacheFigure", "TtftStripFigure", "SweepFigure",
    "SchedulerFigure", "ArrivalFigure", "RequestAnatomy", "KvPerToken",
  ].map((k) => [k, stub]),
);

/** Heading ids exactly as the site's MDX pipeline (rehype-slug) renders them. */
async function renderedIds(source: string): Promise<string[]> {
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkFrontmatter, remarkGfm, remarkMath],
    rehypePlugins: [rehypeSlug],
  });
  const html = renderToStaticMarkup(createElement(Content, { components: STUBS }));
  return [...html.matchAll(/<h[23] id="([^"]+)"/g)].map((m) => m[1]!);
}

function contentFiles(): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".mdx") && !e.name.startsWith("_")) out.push(p);
    }
  };
  walk(path.join(process.cwd(), "content"));
  return out;
}

describe("table of contents", () => {
  it("matches rehype-slug for tricky headings", async () => {
    const md = [
      "## Why `websearch_to_tsquery` ANDs every term",
      "## Results",
      "## Results",
      "### The [reranker](https://example.com) I *didn't* ship",
      "## p_le_0 and snake_case stay intact",
      "## 605 s → 15 s: what changed?",
    ].join("\n\n");
    expect(analyze(md).headings.map((h) => h.id)).toEqual(await renderedIds(md));
  });

  it.each(contentFiles().map((f) => [path.relative(process.cwd(), f), f]))("matches rehype-slug in %s", async (_, file) => {
    const raw = fs.readFileSync(file, "utf8");
    const { content } = matter(raw);
    expect(analyze(content, file).headings.map((h) => h.id)).toEqual(await renderedIds(raw));
  });

  it("strips inline markdown from heading text", () => {
    expect(headingText("The `rrf` [function](x) is **fine**")).toBe("The rrf function is fine");
  });

  it("refuses components in headings, which would break anchors", () => {
    expect(() => analyze('## Score <Metric src="a/b" path="/x" />')).toThrow(/heading/);
  });

  it("refuses an h1 in content", () => {
    expect(() => analyze("# Title")).toThrow(/h1/);
  });
});

describe("reading time and excerpt", () => {
  it("is at least a minute and grows with length", () => {
    expect(analyze("Short.").readingMinutes).toBe(1);
    expect(analyze(Array(2300).fill("word").join(" ")).readingMinutes).toBe(10);
  });

  it("takes the first plain paragraph as the excerpt, skipping components and code", () => {
    const a = analyze('<TLDR>\nskip me\n</TLDR>\n\n```js\nskip()\n```\n\nThe first real paragraph.\n\nSecond.');
    expect(a.excerpt).toBe("The first real paragraph.");
  });
});

describe("frontmatter", () => {
  const ok = { title: "A title", summary: "A summary that is long enough.", date: "2026-12-01", tags: ["retrieval"] };

  it("accepts a valid post", () => {
    expect(PostFrontmatter.parse(ok).date).toBe("2026-12-01");
  });

  it("accepts YAML dates parsed as Date objects", () => {
    expect(PostFrontmatter.parse({ ...ok, date: new Date("2026-12-01T00:00:00Z") }).date).toBe("2026-12-01");
  });

  it.each([
    ["a bad date", { ...ok, date: "Dec 1" }],
    ["no tags", { ...ok, tags: [] }],
    ["an unknown key", { ...ok, draft: true }],
    ["a missing summary", { title: ok.title, date: ok.date, tags: ok.tags }],
  ])("rejects %s", (_, fm) => {
    expect(PostFrontmatter.safeParse(fm).success).toBe(false);
  });

  it("validates notes too", () => {
    expect(NoteFrontmatter.safeParse({ title: "t", date: "2026-12-01", tags: ["tooling"] }).success).toBe(true);
    expect(NoteFrontmatter.safeParse({ title: "t", date: "2026-12-01", tags: [] }).success).toBe(false);
  });
});

describe("drafts", () => {
  const before = process.env.SHOW_DRAFTS;
  afterEach(() => {
    process.env.SHOW_DRAFTS = before;
  });

  it("are never listed unless SHOW_DRAFTS=1", () => {
    process.env.SHOW_DRAFTS = "0";
    expect(getPosts().some((p) => p.draft)).toBe(false);
    expect(getNotes().some((n) => n.draft)).toBe(false);
  });

  it("orders same-day posts by rank, then title", () => {
    const posts = getPosts();
    for (let i = 1; i < posts.length; i++) {
      const [a, b] = [posts[i - 1]!, posts[i]!];
      if (a.date === b.date) expect((a.rank ?? 99) <= (b.rank ?? 99)).toBe(true);
      else expect(a.date > b.date).toBe(true);
    }
  });

  it("all content in the working tree parses and uses known tags", () => {
    process.env.SHOW_DRAFTS = "1";
    expect(() => getPosts()).not.toThrow();
    expect(() => getNotes()).not.toThrow();
  });
});
