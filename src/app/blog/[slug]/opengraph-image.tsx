import { getPost, getPosts } from "@/lib/content";
import { COLORS, drawingFor } from "@/lib/drawings";
import { shortDate } from "@/lib/format";
import { OG_SIZE, ogImage } from "@/lib/og";
import { site } from "@/site.config";

export const alt = "Post title card";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  return ogImage({
    eyebrow: site.name,
    color: COLORS.blue,
    title: post?.title ?? site.name,
    subtitle: post?.summary,
    strip: post ? drawingFor(post.slug) : undefined,
    meta: post ? `${shortDate(post.date)} · ${post.readingMinutes} min read` : undefined,
  });
}
