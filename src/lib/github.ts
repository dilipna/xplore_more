// What content/github.yaml says to leave off the site. Everything public and not named there shows.

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import YAML from "yaml";
import { z } from "zod";

const Config = z
  .object({
    hide_repos: z.array(z.string().regex(/^[\w.-]+\/[\w.-]+$/)).default([]),
    hide_prs: z.array(z.string().regex(/^[\w.-]+\/[\w.-]+#\d+$/)).default([]),
  })
  .strict();

export type Hidden = { repos: Set<string>; prs: Set<string> };

export function parseHidden(raw: unknown): Hidden {
  const c = Config.parse(raw ?? {});
  return { repos: new Set(c.hide_repos.map((r) => r.toLowerCase())), prs: new Set(c.hide_prs.map((p) => p.toLowerCase())) };
}

export const getHidden = cache((): Hidden => parseHidden(YAML.parse(fs.readFileSync(path.join(process.cwd(), "content", "github.yaml"), "utf8"))));
