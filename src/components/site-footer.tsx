import { githubUrl, repoUrl, site } from "@/site.config";

export function SiteFooter() {
  return (
    <footer data-site-footer className="site-footer">
      <div className="shell">
        <nav aria-label="Footer">
          <a href="/topics">Topics</a>
          <a href="/now">Now</a>
          <a href="/resume">Résumé</a>
          <a href="/rss.xml">RSS</a>
          <a href={githubUrl()} rel="me noopener">
            GitHub
          </a>
          <a href={site.linkedin} rel="me noopener">
            LinkedIn
          </a>
          <a href="/colophon">Colophon</a>
          <a href={repoUrl(site.sourceRepo)}>Source</a>
        </nav>
        <span>
          © {new Date().getFullYear()} {site.name}
        </span>
      </div>
    </footer>
  );
}
