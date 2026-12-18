import Link from "next/link";
import { site } from "@/site.config";
import { NavLinks } from "./nav-links";
import { SearchButton } from "./search-button";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header data-site-header className="border-b border-line">
      {/* Wraps (nav on its own row) only on phones; from sm up it never wraps, so font or
          hydration differences can't change the header's height and shift the page. */}
      <div className="mx-auto flex w-full max-w-[44rem] flex-wrap items-center justify-between gap-x-5 gap-y-1 px-5 pb-2 pt-4 sm:flex-nowrap sm:px-6 sm:py-4">
        <Link href="/" className="shrink-0 whitespace-nowrap font-serif text-[1.15rem] font-semibold tracking-tight text-ink">
          {site.name}
        </Link>
        <div className="flex shrink-0 items-center gap-1 sm:order-last">
          <SearchButton />
          <ThemeToggle />
        </div>
        <nav aria-label="Main" className="-mx-1 w-full overflow-x-auto px-1 py-1.5 sm:order-none sm:ml-auto sm:w-auto sm:overflow-visible sm:py-0">
          <NavLinks />
        </nav>
      </div>
    </header>
  );
}
