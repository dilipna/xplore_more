import { site } from "@/site.config";

const NAV = [
  ["/blog", "Writing"],
  ["/notes", "Notes"],
  ["/timeline", "Timeline"],
  ["/resources", "Resources"],
  ["/lab", "Lab"],
  ["/open-source", "Open source"],
  ["/about", "About"],
  ["/search", "Search"],
] as const;

export function SiteHeader() {
  return (
    <header data-site-header className="site-header">
      <div className="shell">
        <a href="/" className="site-name">
          {/* The same mark as src/app/icon.svg */}
          <svg viewBox="0 0 64 64" aria-hidden>
            <rect width="64" height="64" rx="14" fill="var(--accent)" />
            <path d="M19 16h11.5C42 16 48 22.6 48 32s-6 16-17.5 16H19V16zm8 7v18h3.3c6.7 0 9.7-3.4 9.7-9s-3-9-9.7-9H27z" fill="#fff" />
          </svg>
          {site.name}
        </a>
        <nav aria-label="Main">
          {NAV.map(([href, label]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
