// Starts a note: pnpm note "What I learned" [topic]
//
// It writes a draft, which git ignores, so nothing is published until you rename it.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import YAML from "yaml";

const ROOT = join(import.meta.dirname, "..");
const [title, topic = "tooling"] = process.argv.slice(2);

function stop(message: string): never {
  console.error(`new-note: ${message}`);
  process.exit(1);
}

const topics = Object.keys(YAML.parse(readFileSync(join(ROOT, "content", "topics.yaml"), "utf8")) as Record<string, unknown>);
if (!title) stop(`give it a title: pnpm note "What I learned" [topic]\nTopics: ${topics.join(", ")}`);
if (!topics.includes(topic)) stop(`unknown topic "${topic}". Topics: ${topics.join(", ")}`);
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
if (!slug) stop("the title needs at least one letter or number");

const draft = join(ROOT, "content", "notes", `${slug}.draft.mdx`);
if (existsSync(draft) || existsSync(join(ROOT, "content", "notes", `${slug}.mdx`))) stop(`a note called ${slug} already exists`);
const today = new Date();
const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
writeFileSync(
  draft,
  `---
title: ${JSON.stringify(title)}
date: ${date}
tags: [${topic}]
# mark: "404"   # optional: the number or characters it's about, up to 8, shown large
---

What happened, what I expected, and what was actually going on.
`,
);
console.log(`Draft written to content/notes/${slug}.draft.mdx
  Preview: pnpm dev:drafts
  Publish: remove ".draft" from the file name, then commit and push.`);
