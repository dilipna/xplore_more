import { feedItems, rss } from "@/lib/feed";

export const dynamic = "force-static";

export function GET() {
  return new Response(rss(feedItems()), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
