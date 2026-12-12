import createMDX from "@next/mdx";
import type { NextConfig } from "next";

// Strict headers in production. 'unsafe-inline' is needed for the pre-paint theme script,
// Next's inline RSC payload, and the inline styles KaTeX and Shiki emit. Dev keeps Next's defaults.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
  // Every page is statically generated; nothing here needs a server at request time.
  env: {
    SHOW_DRAFTS: process.env.SHOW_DRAFTS === "1" ? "1" : "0",
  },
};

// Turbopack needs plugins as strings with JSON-serializable options.
// Order matters: katex must run before pretty-code, or math blocks get highlighted as code.
const withMDX = createMDX({
  extension: /\.mdx$/,
  options: {
    remarkPlugins: ["remark-frontmatter", "remark-gfm", "remark-math"],
    rehypePlugins: [
      "rehype-slug",
      ["rehype-autolink-headings", { behavior: "wrap", properties: { className: ["heading-link"] } }],
      ["rehype-katex", { strict: false, output: "htmlAndMathml" }],
      [
        "rehype-pretty-code",
        {
          // Chosen by computing every token colour against our code backgrounds: all >= 4.5:1.
          theme: { light: "github-light-high-contrast", dark: "github-dark-default" },
          keepBackground: false,
          defaultLang: { block: "text" },
        },
      ],
    ],
  },
});

export default withMDX(nextConfig);
