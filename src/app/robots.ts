import type { MetadataRoute } from "next";
import { showDrafts } from "@/lib/content";
import { site } from "@/site.config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  // A build with drafts visible must never be indexed, wherever it ends up.
  if (showDrafts()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
