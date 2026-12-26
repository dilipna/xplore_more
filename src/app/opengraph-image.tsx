import { drawingFor } from "@/lib/drawings";
import { OG_SIZE, ogImage } from "@/lib/og";
import { site } from "@/site.config";

export const alt = `${site.name}: ${site.tagline}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ eyebrow: site.name, title: site.tagline, subtitle: site.description, strip: drawingFor("prefix-cache-prompt-layout") });
}
