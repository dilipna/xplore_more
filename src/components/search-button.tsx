"use client";

import { useSyncExternalStore } from "react";
import { SearchIcon } from "./icons";

export const OPEN_SEARCH_EVENT = "open-search";

const subscribe = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function SearchButton() {
  // Server and first client render agree on "⌘K"; the client then corrects it for non-Macs.
  const mac = useSyncExternalStore(subscribe, isMac, () => true);
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
      aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
      className="inline-flex h-9 items-center gap-2 rounded-md px-2 text-muted transition-colors hover:bg-accent-soft hover:text-ink sm:border sm:border-line sm:px-2.5"
    >
      <SearchIcon size={16} />
      {/* The accessible name is "Search" plus the visible shortcut, so it contains what sighted users see. */}
      <span className="sr-only">Search</span>
      <kbd className="hidden rounded border border-line bg-surface px-1.5 font-mono text-[0.7rem] leading-5 text-muted sm:inline">
        {mac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}
