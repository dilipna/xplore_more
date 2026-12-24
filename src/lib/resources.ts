// The library in content/resources.yaml: validated once, then listed on /resources, on topic
// pages, and under any post or note that names an entry's id in its frontmatter.

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import YAML from "yaml";
import { z } from "zod";
import { CONTENT_DIR, topicMap } from "./content";

export const KINDS = ["paper", "article", "docs", "code", "book", "course", "talk", "blog"] as const;

const Entry = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: z.string().min(1),
    url: z.url({ protocol: /^https$/ }),
    by: z.string().min(1),
    kind: z.enum(KINDS),
    /** The first topic decides where it sits on /resources. Only blogs have none. */
    topics: z.array(z.string()),
    why: z.string().min(10).max(260),
  })
  .strict();

export type Resource = z.infer<typeof Entry>;

export function parseResources(data: unknown, topics: ReadonlySet<string>): Resource[] {
  const all = z.array(Entry).parse(data);
  const ids = new Set<string>();
  const urls = new Set<string>();
  for (const r of all) {
    if (ids.has(r.id)) throw new Error(`resources.yaml: duplicate id "${r.id}"`);
    if (urls.has(r.url)) throw new Error(`resources.yaml: ${r.url} is listed twice`);
    ids.add(r.id);
    urls.add(r.url);
    const unknown = r.topics.filter((t) => !topics.has(t));
    if (unknown.length) throw new Error(`resources.yaml ${r.id}: unknown topic(s) ${unknown.join(", ")}`);
    if (!r.topics.length && r.kind !== "blog") throw new Error(`resources.yaml ${r.id}: needs at least one topic`);
  }
  return all;
}

export const getResources = cache((): Resource[] =>
  parseResources(YAML.parse(fs.readFileSync(path.join(CONTENT_DIR, "resources.yaml"), "utf8")), new Set(topicMap().keys())),
);

export const resourcesFor = (topic: string) => getResources().filter((r) => r.topics.includes(topic));

/** Resolves frontmatter ids in the order given. An unknown id fails the build. */
export function resolveResources(ids: string[], where: string): Resource[] {
  const byId = new Map(getResources().map((r) => [r.id, r]));
  return ids.map((id) => {
    const r = byId.get(id);
    if (!r) throw new Error(`${where}: unknown resource "${id}". Add it to content/resources.yaml first.`);
    return r;
  });
}
