"use client";

import { SearchIcon } from "./icons";

export const OPEN_SEARCH_EVENT = "open-search";

/**
 * Shows "/" as the hint: it works on every platform (⌘K and Ctrl+K work too), and unlike a
 * platform-detected label it renders identically on server and client, so hydration can't
 * change the header's width and shift the page.
 */
export function SearchButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
      aria-keyshortcuts="/ Control+K Meta+K"
      title="Search (/ or Ctrl+K)"
      className="inline-flex h-9 items-center gap-2 rounded-md px-2 text-muted transition-colors hover:bg-accent-soft hover:text-ink sm:border sm:border-line sm:px-2.5"
    >
      <SearchIcon size={16} />
      {/* The accessible name is "Search" plus the visible hint, so it contains what sighted users see. */}
      <span className="sr-only">Search</span>
      <kbd className="hidden w-5 rounded border border-line bg-surface text-center font-mono text-[0.7rem] leading-5 text-muted sm:inline-block">
        /
      </kbd>
    </button>
  );
}
