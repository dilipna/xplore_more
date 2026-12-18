import Link from "next/link";
import { githubUrl, repoUrl, site } from "@/site.config";

export function SiteFooter() {
  const year = new Date().getFullYear();
  const links = [
    { href: "/rss.xml", label: "RSS" },
    { href: githubUrl(), label: "GitHub", external: true },
    { href: site.linkedin, label: "LinkedIn", external: true },
    { href: "/topics", label: "Topics" },
    { href: "/colophon", label: "Colophon" },
    { href: repoUrl(site.sourceRepo), label: "Source", external: true },
  ];
  return (
    <footer data-site-footer className="mt-24 border-t border-line">
      <div className="mx-auto flex w-full max-w-[44rem] flex-col gap-4 px-5 py-10 text-sm text-muted sm:px-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map((l) => (
            <li key={l.href}>
              {l.external ? (
                <a href={l.href} rel="me noopener" className="hover:text-ink">
                  {l.label}
                </a>
              ) : (
                <Link href={l.href} className="hover:text-ink">
                  {l.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap items-center justify-between gap-2 text-[0.8rem] text-faint">
          <span>
            © {year} {site.name}. Source code MIT-licensed.
          </span>
          <span className="hidden sm:inline">
            <kbd className="font-mono">/</kbd> or <kbd className="font-mono">⌘K</kbd> search · <kbd className="font-mono">j</kbd>/<kbd className="font-mono">k</kbd> move
            through lists
          </span>
        </p>
      </div>
    </footer>
  );
}
