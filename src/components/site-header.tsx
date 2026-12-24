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
    <header data-site-header className="site-bar">
      <a href="/" className="site-name">
        {site.name}
      </a>
      <nav aria-label="Main">
        {NAV.map(([href, label]) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
