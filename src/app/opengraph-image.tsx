import { drawingFor } from "@/lib/drawings";
import { OG_SIZE, ogImage } from "@/lib/og";
import { ossStats } from "@/lib/oss";
import { mergedProjects } from "@/lib/projects";
import { site } from "@/site.config";

export const alt = `${site.name}: ${site.tagline}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  // What a recruiter sees under a shared link: the count, and the three best-known projects.
  const stats = ossStats();
  const names = mergedProjects().slice(0, 3).map((p) => p.name);
  const subtitle = `${stats.merged} pull requests merged into ${stats.mergedRepos} open-source projects, including ${names.join(", ")}.`;
  return ogImage({ eyebrow: site.name, title: site.tagline, subtitle, strip: drawingFor("prefix-cache-prompt-layout") });
}
