// The only place the blog's public identity lives. Everything else reads from here.
// Keep this file free of imports and non-erasable TypeScript: Node scripts in scripts/
// import it directly with native type stripping.

export type OpenToWork = { show: boolean; text: string };

export const site = {
  name: "Dilip Nallamasa",
  /** Used in the header and in <title> templates. */
  title: "Dilip Nallamasa",
  tagline: "I find the quietly wrong numbers in AI systems, prove them, and fix them.",
  /** One or two sentences under the tagline on the home page, in my own voice. */
  intro:
    "I'm Dilip. I write about retrieval, LLM serving and measurement: what I built, how I checked it, and what I learned when the numbers disagreed with me.",
  description:
    "Technical writing on retrieval, LLM serving and measurement: what I build, how I check it, and what I'm learning.",
  locale: "en-US",
  /**
   * Canonical origin. NEXT_PUBLIC_SITE_URL overrides it (e.g. for a custom domain). Production
   * builds fall back to the live address, so a missing env var can never put localhost into
   * canonical URLs, share cards or feeds; only `next dev` uses localhost.
   */
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NODE_ENV === "production" ? "https://dilip-nallamasa.vercel.app" : "http://localhost:3000")
  ).replace(/\/+$/, ""),

  github: "dilipna",
  linkedin: "https://www.linkedin.com/in/dilip-n-ab1091417/",
  openToWork: {
    show: true,
    text: "M.S. in Artificial Intelligence at the University at Buffalo, graduating December 2026. Open to new-grad AI/ML engineering roles.",
  } as OpenToWork,
  /** The older portfolio site, kept alongside this blog. */
  portfolio: "https://dilip-portfolio-one.vercel.app",

  /** This blog's own source. */
  sourceRepo: "dilipna/xplore_more",
  /** The news engine the eval posts are about, frozen at a tag. */
  engine: { repo: "dilipna/xploremore-engine", ref: "engine-v1" },
};

export const githubUrl = (path = "") => `https://github.com/${site.github}${path}`;
export const repoUrl = (repo: string, path = "") => `https://github.com/${repo}${path}`;
