// The only place the blog's public identity lives. Everything else reads from here.
// Keep this file free of imports and non-erasable TypeScript: Node scripts in scripts/
// import it directly with native type stripping.

export type OpenToWork = { show: boolean; text: string };

export const site = {
  name: "Dilip Nallamasa",
  /** Used in the header and in <title> templates. */
  title: "Dilip Nallamasa",
  tagline: "I find the quietly wrong numbers in LLM inference, prove them, and fix them.",
  /** Phrases of the tagline the home page marks up: a squiggle, a dotted line, a highlighter. */
  taglineMarks: { wrong: "quietly wrong numbers", proved: "prove them", fixed: "fix them" },
  /** One or two sentences under the tagline on the home page, in my own voice. */
  intro:
    "I'm Dilip. I work on LLM inference: KV caches, scheduling, speculative decoding and the benchmarks that measure them. Everything here comes with the data behind it, most of it measured on a 4 GB laptop GPU.",
  description:
    "Technical writing on LLM inference: KV caches, scheduling, speculative decoding, benchmarks and retrieval, with the data behind every number.",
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
    text: "M.S. in Artificial Intelligence at the University at Buffalo, graduating December 2026. Open to new-grad LLM inference and AI/ML engineering roles.",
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
