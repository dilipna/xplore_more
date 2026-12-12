"use client";

import type MiniSearch from "minisearch";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { SearchDoc } from "@/lib/search";
import { SearchIcon } from "./icons";
import { OPEN_SEARCH_EVENT } from "./search-button";

const TYPE_LABEL: Record<SearchDoc["type"], string> = {
  post: "Post",
  note: "Note",
  pr: "Pull request",
  topic: "Topic",
  page: "Page",
};

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  return !!t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
}

export function CommandPalette() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);

  const show = useCallback(() => setOpen(true), []);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !isTyping(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, show);
    };
  }, [show]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      input.current?.focus();
      if (!docs && !failed) {
        fetch("/search.json")
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
          .then((json: SearchDoc[]) => setDocs(json))
          .catch(() => setFailed(true));
      }
    } else if (!open && d.open) {
      d.close();
    }
  }, [open, docs, failed]);

  // The index library loads with the data, the first time search opens, not on every page.
  const [index, setIndex] = useState<MiniSearch<SearchDoc> | null>(null);
  useEffect(() => {
    if (!docs || index) return;
    let alive = true;
    import("minisearch").then(({ default: MS }) => {
      const ms = new MS<SearchDoc>({
        fields: ["title", "summary", "headings", "tags", "meta"],
        storeFields: ["id"],
        searchOptions: { boost: { title: 3, tags: 1.5, headings: 1.2 }, prefix: true, fuzzy: 0.2, combineWith: "AND" },
      });
      ms.addAll(docs);
      if (alive) setIndex(ms);
    });
    return () => {
      alive = false;
    };
  }, [docs, index]);

  const results = useMemo((): SearchDoc[] => {
    if (!docs) return [];
    const q = query.trim();
    if (!q) {
      const recent = docs.filter((d) => d.type === "post" || d.type === "note").slice(0, 5);
      return [...recent, ...docs.filter((d) => d.type === "page")].slice(0, 12);
    }
    const byId = new Map(docs.map((d) => [d.id, d]));
    let hits = index?.search(q) ?? [];
    if (hits.length === 0) hits = index?.search(q, { combineWith: "OR" }) ?? [];
    return hits.slice(0, 12).flatMap((h) => byId.get(h.id as string) ?? []);
  }, [docs, index, query]);

  const go = (doc: SearchDoc | undefined) => {
    if (!doc) return;
    setOpen(false);
    setQuery("");
    router.push(doc.url);
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    }
  };

  useEffect(() => {
    document.getElementById(`search-result-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <dialog
      ref={dialog}
      aria-label="Search the site"
      onClose={() => setOpen(false)}
      onClick={(e) => {
        if (e.target === dialog.current) setOpen(false);
      }}
      className="m-auto mt-[12vh] w-[min(40rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-paper p-0 text-ink shadow-2xl backdrop:bg-black/35 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <SearchIcon size={18} className="shrink-0 text-muted" />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onInputKey}
          placeholder="Search posts, notes, pull requests…"
          aria-label="Search"
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={results[active] ? `search-result-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          className="h-14 w-full bg-transparent font-sans text-base outline-none placeholder:text-faint"
        />
        <kbd className="hidden rounded border border-line px-1.5 font-mono text-[0.7rem] text-muted sm:inline">esc</kbd>
      </div>
      <ul id="search-results" role="listbox" aria-label="Results" className="max-h-[min(60vh,28rem)] overflow-y-auto p-2">
        {failed ? (
          <li className="px-3 py-6 text-center font-sans text-sm text-muted">Search is unavailable right now.</li>
        ) : !docs || (query.trim() && !index) ? (
          <li className="px-3 py-6 text-center font-sans text-sm text-muted">Loading…</li>
        ) : results.length === 0 ? (
          <li className="px-3 py-6 text-center font-sans text-sm text-muted">Nothing matches &ldquo;{query}&rdquo;.</li>
        ) : (
          results.map((r, i) => (
            <li
              key={r.id}
              id={`search-result-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(r)}
              className={`cursor-pointer rounded-lg px-3 py-2.5 font-sans ${i === active ? "bg-accent-soft" : ""}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[0.95rem] font-medium text-ink">{r.title}</span>
                <span className="shrink-0 text-[0.7rem] uppercase tracking-wide text-muted">{TYPE_LABEL[r.type]}</span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-[0.8rem] text-muted">{r.meta ? `${r.meta} · ${r.summary}` : r.summary}</p>
            </li>
          ))
        )}
      </ul>
      <div className="flex items-center gap-4 border-t border-line px-4 py-2 font-sans text-[0.72rem] text-muted">
        <span>
          <kbd className="font-mono">↑</kbd> <kbd className="font-mono">↓</kbd> to move
        </span>
        <span>
          <kbd className="font-mono">↵</kbd> to open
        </span>
        <span className="ml-auto">{docs ? `${docs.length} items indexed` : ""}</span>
      </div>
    </dialog>
  );
}
