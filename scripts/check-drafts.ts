// Fails if a draft or a fact-check list is tracked by git, or if a built page is a draft.
// Drafts are published by renaming them, never by committing the draft file.
//
//   node scripts/check-drafts.ts          checks git's index
//   node scripts/check-drafts.ts --build  also checks the built site for draft pages

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const problems: string[] = [];

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);
for (const f of tracked) {
  if (/(^|\/)[^/]+\.draft(\/|\.mdx$)/.test(f)) problems.push(`tracked draft: ${f}`);
  if (/(^|\/)CHECKLIST\.md$/.test(f) && f.startsWith("content/")) problems.push(`tracked checklist: ${f}`);
}

if (process.argv.includes("--build")) {
  const app = join(ROOT, ".next", "server", "app");
  if (!existsSync(app)) {
    console.error("check-drafts --build: no build output. Run `pnpm build` first.");
    process.exit(2);
  }
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") ? [p] : [];
    });
  for (const f of walk(app)) {
    if (readFileSync(f, "utf8").includes("Not published: visible only when the site runs with")) {
      problems.push(`draft rendered into the build: ${f.slice(ROOT.length + 1)} (was SHOW_DRAFTS=1 set?)`);
    }
  }
}

if (problems.length) {
  console.error(`check-drafts: ${problems.length} problem(s)\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`check-drafts: ok (${tracked.length} tracked files${process.argv.includes("--build") ? ", build checked" : ""}).`);
