import { getNote, getNotes } from "@/lib/content";
import { shortDate } from "@/lib/format";
import { OG_SIZE, ogImage } from "@/lib/og";
import { site } from "@/site.config";

export const alt = "Note title card";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getNotes().map((n) => ({ slug: n.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const note = getNote((await params).slug);
  return ogImage({
    eyebrow: site.name,
    title: note?.title ?? site.name,
    subtitle: note?.summary,
    mark: note?.mark,
    meta: note ? shortDate(note.date) : undefined,
  });
}
