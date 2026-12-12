"use client";

import { useEffect } from "react";
import { MoonIcon, SunIcon } from "./icons";

const KEY = "theme";

/**
 * The initial theme is set before paint by the inline script in layout.tsx, so this button
 * renders the same markup on server and client and shows the right icon through CSS alone.
 */
export function ThemeToggle() {
  useEffect(() => {
    // Follow the OS until the visitor makes a choice of their own.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(KEY);
      } catch {}
      if (stored !== "light" && stored !== "dark") {
        document.documentElement.dataset.theme = mq.matches ? "dark" : "light";
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark theme"
      title="Toggle dark theme"
      className="inline-flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-accent-soft hover:text-ink"
    >
      <MoonIcon size={17} className="dark:hidden" />
      <SunIcon size={17} className="hidden dark:block" />
    </button>
  );
}

/** Runs in <head> before first paint. Kept tiny and dependency-free. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})()`;
