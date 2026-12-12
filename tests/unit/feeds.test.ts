import { afterEach, describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { getNotes, getPosts } from "@/lib/content";
import { feedItems, jsonFeed, rss, type FeedItem } from "@/lib/feed";
import { escapeXml, rfc822 } from "@/lib/format";

const item: FeedItem = {
  kind: "post",
  title: 'Fusion & <ranking> "quotes"',
  url: "/blog/x",
  summary: "a < b & c",
  date: "2026-12-10",
  tags: ["retrieval"],
};

describe("feeds", () => {
  it("escapes XML in RSS", () => {
    const xml = rss([item]);
    expect(xml).toContain("<title>Fusion &amp; &lt;ranking&gt; &quot;quotes&quot;</title>");
    expect(xml).toContain("<description>a &lt; b &amp; c</description>");
    expect(xml).not.toMatch(/<title>[^<]*<ranking>/);
    expect(xml.match(/<item>/g)).toHaveLength(1);
  });

  it("dates items at noon UTC so no timezone shows the previous day", () => {
    expect(rfc822("2026-12-10")).toBe("Thu, 10 Dec 2026 12:00:00 GMT");
  });

  it("produces a JSON Feed 1.1 document", () => {
    const feed = jsonFeed([item]);
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.items[0]).toMatchObject({ title: item.title, tags: ["post", "retrieval"] });
    expect(() => JSON.parse(JSON.stringify(feed))).not.toThrow();
  });

  it("escapes every XML special character", () => {
    expect(escapeXml(`<&>"'`)).toBe("&lt;&amp;&gt;&quot;&apos;");
  });
});

describe("drafts stay out of feeds and the sitemap", () => {
  const before = process.env.SHOW_DRAFTS;
  afterEach(() => {
    process.env.SHOW_DRAFTS = before;
  });

  it("even when drafts are visible locally", () => {
    process.env.SHOW_DRAFTS = "1";
    const draftUrls = [...getPosts(), ...getNotes()].filter((x) => x.draft).map((x) => x.url);
    const feedUrls = feedItems().map((i) => i.url);
    const mapUrls = sitemap().map((e) => new URL(e.url).pathname);
    for (const u of draftUrls) {
      expect(feedUrls).not.toContain(u);
      expect(mapUrls).not.toContain(u);
    }
  });
});
