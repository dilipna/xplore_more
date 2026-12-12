import { feedItems, jsonFeed } from "@/lib/feed";

export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(jsonFeed(feedItems()), null, 2), {
    headers: { "Content-Type": "application/feed+json; charset=utf-8" },
  });
}
