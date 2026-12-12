import type { Metadata } from "next";
import { site } from "@/site.config";

// Next merges metadata shallowly per key: a page that sets `alternates` or `openGraph`
// replaces the root's object. Every page builds its metadata here so the feed links,
// canonical URL and Open Graph site name are always present together.

export const feedAlternates = {
  "application/rss+xml": [{ url: "/rss.xml", title: `${site.name} (RSS)` }],
  "application/feed+json": [{ url: "/feed.json", title: `${site.name} (JSON Feed)` }],
};

type PageMetaInput = {
  title?: string;
  description?: string;
  path: string;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
  canonical?: string;
  noindex?: boolean;
};

// Posts and notes have their own opengraph-image files, which take priority. Every other page
// would lose the site-wide card once it sets `openGraph`, so it is named explicitly here.
const DEFAULT_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${site.name}: ${site.tagline}` };

export function pageMeta(input: PageMetaInput): Metadata {
  const description = input.description ?? site.description;
  const canonical = input.canonical ?? input.path;
  const images = input.type === "article" ? undefined : [DEFAULT_IMAGE];
  return {
    ...(input.title ? { title: input.title } : {}),
    description,
    alternates: { canonical, types: feedAlternates },
    openGraph: {
      type: input.type ?? "website",
      siteName: site.name,
      locale: "en_US",
      url: input.path,
      title: input.title ?? site.title,
      description,
      ...(images ? { images } : {}),
      ...(input.type === "article"
        ? {
            publishedTime: input.publishedTime,
            modifiedTime: input.modifiedTime ?? input.publishedTime,
            authors: [site.url + "/about"],
            tags: input.tags,
          }
        : {}),
    },
    twitter: { card: "summary_large_image", title: input.title ?? site.title, description, ...(images ? { images } : {}) },
    ...(input.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

export function personJsonLd() {
  return {
    "@type": "Person",
    "@id": `${site.url}/#person`,
    name: site.name,
    url: site.url,
    sameAs: [`https://github.com/${site.github}`, site.linkedin],
  };
}

/** Serialises JSON-LD safely for a <script> tag. */
export function jsonLd(data: object): { __html: string } {
  return { __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") };
}
