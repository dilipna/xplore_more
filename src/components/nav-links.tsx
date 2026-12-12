"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV = [
  { href: "/blog", label: "Writing" },
  { href: "/notes", label: "Notes" },
  { href: "/open-source", label: "Open source" },
  { href: "/now", label: "Now" },
  { href: "/about", label: "About" },
] as const;

export function NavLinks() {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-x-4 sm:gap-x-5">
      {NAV.map(({ href, label }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`whitespace-nowrap text-[0.9rem] transition-colors hover:text-ink ${
                active ? "font-medium text-ink underline decoration-accent decoration-2 underline-offset-[0.55em]" : "text-muted"
              }`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
