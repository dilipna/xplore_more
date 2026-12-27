import { site } from "@/site.config";

const NAV = [
  ["/blog", "Writing", "c-post"],
  ["/notes", "Notes", "c-note"],
  ["/projects", "Projects", "c-project"],
  ["/timeline", "Timeline", "c-time"],
  ["/resources", "Resources", "c-reading"],
  ["/lab", "Lab", "c-lab"],
  ["/open-source", "Open source", "c-merged"],
  ["/about", "About", "c-me"],
  ["/search", "Search", "c-post"],
] as const;

export function SiteHeader() {
  return (
    <header data-site-header className="site-header">
      <div className="shell">
        <a href="/" className="site-name">
          {site.name}
        </a>
        <nav aria-label="Main">
          {NAV.map(([href, label, color]) => (
            <a key={href} href={href} className={color}>
              {label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
