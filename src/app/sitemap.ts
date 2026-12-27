import type { MetadataRoute } from "next";
import { getNotes, getPosts, getTopics, tagCounts } from "@/lib/content";
import { getContributions } from "@/lib/oss";
import { site } from "@/site.config";

export const dynamic = "force-static";

/** Every published URL. Drafts are excluded even when they are visible locally. */
export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getPosts().filter((p) => !p.draft);
  const notes = getNotes().filter((n) => !n.draft);
  const counts = tagCounts();
  const prs = getContributions();
  const latest = [...posts, ...notes].map((x) => x.date).sort().at(-1);
  const page = (path: string, lastModified?: string) => ({
    url: `${site.url}${path}`,
    ...(lastModified ? { lastModified } : {}),
  });
  return [
    page("/", latest),
    page("/blog", posts[0]?.date),
    page("/notes", notes[0]?.date),
    page("/timeline", latest),
    page("/resources"),
    page("/search"),
    page("/lab"),
    page("/open-source"),
    page("/projects"),
    page("/resume"),
    page("/now"),
    page("/about"),
    page("/topics"),
    page("/colophon"),
    ...posts.map((p) => page(p.url, p.updated ?? p.date)),
    ...notes.map((n) => page(n.url, n.date)),
    ...getTopics()
      .filter((t) => (counts.get(t.slug) ?? 0) > 0 || prs.some((c) => c.areas.includes(t.slug)))
      .map((t) => page(`/topics/${t.slug}`)),
  ];
}
