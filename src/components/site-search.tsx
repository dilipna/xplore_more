"use client";

import MiniSearch from "minisearch";
import { useEffect, useMemo, useState } from "react";
import type { SearchDoc } from "@/lib/search";

const TYPE_LABEL: Record<SearchDoc["type"], string> = {
  post: "post",
  note: "note",
  pr: "pull request",
  resource: "resource",
  topic: "topic",
  page: "page",
};

const TYPE_COLOR: Partial<Record<SearchDoc["type"], string>> = { post: "c-post", note: "c-note", pr: "c-merged", resource: "c-reading" };

function buildIndex(docs: SearchDoc[]) {
  const ms = new MiniSearch<SearchDoc>({
    fields: ["title", "summary", "headings", "tags", "meta"],
    storeFields: ["id"],
    searchOptions: { boost: { title: 3, tags: 1.5, headings: 1.2 }, prefix: true, fuzzy: 0.2, combineWith: "AND" },
  });
  ms.addAll(docs);
  return ms;
}

export function SiteSearch() {
  const [query, setQuery] = useState("");
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/search.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json: SearchDoc[]) => {
        setDocs(json);
        // /search?q=kv+cache is a shareable link.
        const q = new URLSearchParams(window.location.search).get("q");
        if (q) setQuery((typed) => typed || q);
      })
      .catch(() => setFailed(true));
  }, []);

  const index = useMemo(() => (docs ? buildIndex(docs) : null), [docs]);
  const q = query.trim();
  const results = useMemo(() => {
    if (!docs || !index || !q) return [];
    const byId = new Map(docs.map((d) => [d.id, d]));
    let hits = index.search(q);
    if (!hits.length) hits = index.search(q, { combineWith: "OR" });
    return hits.slice(0, 30).flatMap((h) => byId.get(h.id as string) ?? []);
  }, [docs, index, q]);

  return (
    <>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="q">Search posts, notes, pull requests and resources</label>
        <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" spellCheck={false} />
      </form>
      <p role="status">
        {failed
          ? "Search is unavailable right now."
          : q && docs
            ? `${results.length === 30 ? "First 30 results" : `${results.length} result${results.length === 1 ? "" : "s"}`}`
            : ""}
      </p>
      <ul className="entries compact">
        {results.map((r) => (
          <li key={r.id} className={TYPE_COLOR[r.type]}>
            <a href={r.url} className="title">
              {r.title}
            </a>
            <p className="facts">
              <span>{TYPE_LABEL[r.type]}</span>
              {r.meta ? <span>{r.meta}</span> : null}
            </p>
            <p className="about">{r.summary}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
