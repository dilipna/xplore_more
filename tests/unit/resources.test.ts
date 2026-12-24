import { describe, expect, it } from "vitest";
import { clientExports, isInteractive, toPlainHtml } from "../../scripts/plain-html";
import { getNotes, getPosts } from "@/lib/content";
import { getResources, parseResources, resolveResources } from "@/lib/resources";

const ok = { id: "a", title: "A", url: "https://a.example/", by: "Someone", kind: "paper", topics: ["data"], why: "Good for something." };
const topics = new Set(["data"]);

describe("the resource library", () => {
  it("parses, and every id a post or note names exists", () => {
    expect(getResources().length).toBeGreaterThan(50);
    for (const p of [...getPosts(), ...getNotes()]) expect(() => resolveResources(p.resources, p.url)).not.toThrow();
  });

  it("gives every published post further reading", () => {
    expect(getPosts().filter((p) => !p.draft && !p.resources.length).map((p) => p.slug)).toEqual([]);
  });

  it("rejects duplicates, unknown topics, non-https links and unknown ids", () => {
    expect(parseResources([ok], topics)).toHaveLength(1);
    expect(() => parseResources([ok, { ...ok, url: "https://b.example/" }], topics)).toThrow(/duplicate id/);
    expect(() => parseResources([ok, { ...ok, id: "b" }], topics)).toThrow(/listed twice/);
    expect(() => parseResources([{ ...ok, topics: ["nope"] }], topics)).toThrow(/unknown topic/);
    expect(() => parseResources([{ ...ok, url: "http://a.example/" }], topics)).toThrow();
    expect(() => resolveResources(["no-such-id"], "here")).toThrow(/unknown resource/);
  });
});

describe("plain-html build step", () => {
  const page =
    '<html><head><link rel="stylesheet" href="/a.css"/><link rel="preload" as="script" href="/x.js"/><script src="/x.js" async=""></script></head>' +
    '<body><p>Hi<!-- --> there</p><script type="application/ld+json">{"a":1}</script><script>self.__next_f.push([1,"\\"Toc\\""])</script>' +
    '<link rel="icon" href="/i.svg"/></body></html>';

  it("removes scripts and keeps content, styles, JSON-LD and icons", () => {
    expect(toPlainHtml(page)).toBe(
      '<html><head><link rel="stylesheet" href="/a.css"/><link rel="icon" href="/i.svg"/></head>' +
        '<body><p>Hi there</p><script type="application/ld+json">{"a":1}</script></body></html>',
    );
  });

  it("recognises pages that use a client component", () => {
    const names = clientExports(['"use client";\nexport function Chart() {}', "export function Server() {}"]);
    expect(names).toEqual(["Chart"]);
    expect(isInteractive('push([1,"I[1,[],\\"Chart\\"]"])', names)).toBe(true);
    expect(isInteractive(page, names)).toBe(false);
  });
});
