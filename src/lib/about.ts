import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import YAML from "yaml";
import { z } from "zod";

const month = z.union([z.string().regex(/^\d{4}(-\d{2})?$/), z.literal("present"), z.number().int()]).transform(String);

const About = z
  .object({
    experience: z.array(
      z
        .object({
          org: z.string(),
          role: z.string(),
          where: z.string().optional(),
          start: month,
          end: month,
          expected: z.boolean().optional(),
          summary: z.string().optional(),
        })
        .strict(),
    ),
    education: z.array(
      z.object({ school: z.string(), degree: z.string(), where: z.string().optional(), start: month, end: month }).strict(),
    ),
    publications: z.array(z.object({ title: z.string(), venue: z.string(), url: z.url(), year: z.number().optional() }).strict()),
    projects: z.array(
      z.object({ name: z.string(), summary: z.string(), url: z.url().optional(), code: z.url().optional() }).strict(),
    ),
  })
  .strict();

export type AboutData = z.infer<typeof About>;

export const getAbout = cache((): AboutData => {
  const file = path.join(process.cwd(), "content", "about.yaml");
  return About.parse(YAML.parse(fs.readFileSync(file, "utf8")));
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function period(start: string, end: string, expected?: boolean): string {
  const f = (s: string) => {
    if (s === "present") return "present";
    const [y, m] = s.split("-");
    return m ? `${MONTHS[Number(m) - 1]} ${y}` : y!;
  };
  return `${f(start)} – ${f(end)}${expected ? " (expected)" : ""}`;
}
