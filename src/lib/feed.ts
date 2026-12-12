import { getNotes, getPosts } from "./content";
import { escapeXml, rfc3339, rfc822 } from "./format";
import { site } from "@/site.config";

export type FeedItem = {
  kind: "post" | "note";
  title: string;
  url: string;
  summary: string;
  date: string;
  updated?: string;
  tags: string[];
};

/** Published posts and notes, newest first. Drafts are never in a feed. */
export function feedItems(limit = 50): FeedItem[] {
  return [
    ...getPosts().filter((p) => !p.draft).map((p) => ({ kind: "post" as const, title: p.title, url: p.url, summary: p.summary, date: p.date, updated: p.updated, tags: p.tags })),
    ...getNotes().filter((n) => !n.draft).map((n) => ({ kind: "note" as const, title: n.title, url: n.url, summary: n.summary, date: n.date, tags: n.tags })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export function rss(items: FeedItem[]): string {
  const latest = items[0]?.date;
  const body = items
    .map(
      (i) => `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${site.url}${i.url}</link>
      <guid isPermaLink="true">${site.url}${i.url}</guid>
      <pubDate>${rfc822(i.date)}</pubDate>
      <description>${escapeXml(i.summary)}</description>
      <category>${i.kind}</category>
${i.tags.map((t) => `      <category>${escapeXml(t)}</category>`).join("\n")}
    </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.name)}</title>
    <link>${site.url}</link>
    <description>${escapeXml(site.description)}</description>
    <language>en-us</language>
    <atom:link href="${site.url}/rss.xml" rel="self" type="application/rss+xml"/>
${latest ? `    <lastBuildDate>${rfc822(latest)}</lastBuildDate>\n` : ""}${body}
  </channel>
</rss>
`;
}

export function jsonFeed(items: FeedItem[]) {
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: site.name,
    home_page_url: site.url,
    feed_url: `${site.url}/feed.json`,
    description: site.description,
    language: "en-US",
    authors: [{ name: site.name, url: site.url }],
    items: items.map((i) => ({
      id: `${site.url}${i.url}`,
      url: `${site.url}${i.url}`,
      title: i.title,
      summary: i.summary,
      content_text: i.summary,
      date_published: rfc3339(i.date),
      ...(i.updated ? { date_modified: rfc3339(i.updated) } : {}),
      tags: [i.kind, ...i.tags],
    })),
  };
}
