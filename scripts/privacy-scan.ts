// Fails if personal or machine-specific data appears in what gets published.
//
//   node scripts/privacy-scan.ts          scans content/, src/, public/, scripts/, tests/ and root config
//   node scripts/privacy-scan.ts --build  scans the built site in .next/ (HTML, RSC payloads, JSON, JS)
//
// The only identity allowed on the site is what src/site.config.ts deliberately publishes.
// Known false positives (e.g. a hash that looks like a phone number) go in
// scripts/privacy-allowlist.txt, one exact matched string per line.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const build = process.argv.includes("--build");

type Rule = { name: string; re: RegExp };
const RULES: Rule[] = [
  { name: "email address", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { name: "phone number", re: /(?<![\w.\/#-])(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?![\w.-])/g },
  { name: "Windows user path", re: /[A-Za-z]:\\+Users\\+[^\\\s"']+/gi },
  { name: "Unix home path", re: /\/(?:home|Users)\/[a-z][\w.-]+\//g },
  { name: "OneDrive path", re: /OneDrive/g },
  { name: "scratchpad path", re: /scratchpad/gi },
  { name: "engine secret name", re: /author_salt|web_api_key/g },
  { name: "local data folder", re: /(?<![\w-])\.data\//g },
  { name: "GitHub token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/g },
  { name: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
];

// Strings that legitimately match a rule.
const BUILTIN_ALLOW = new Set<string>([
  "noreply@anthropic.com", // attribution trailer, if it ever appears in docs
]);
const allowFile = join(ROOT, "scripts", "privacy-allowlist.txt");
const ALLOW = new Set([
  ...BUILTIN_ALLOW,
  ...(existsSync(allowFile)
    ? readFileSync(allowFile, "utf8")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#"))
    : []),
]);

const TEXT_EXT = new Set([
  ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".mdx", ".yaml", ".yml", ".css", ".html",
  ".txt", ".xml", ".svg", ".rsc", ".body", ".meta", ".webmanifest", "",
]);
const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "test-results", "playwright-report", "coverage", ".vercel", ".lighthouseci", "lighthouse-report"]);

// This file and the allowlist necessarily contain the patterns they look for.
const SELF = new Set([join(ROOT, "scripts", "privacy-scan.ts"), allowFile]);

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!build && SKIP_DIRS.has(name)) continue;
      if (build && (name === "cache" || name === "node_modules")) continue;
      walk(p, out);
    } else if (TEXT_EXT.has(extname(name)) && st.size < 5_000_000) {
      out.push(p);
    }
  }
  return out;
}

function isDraftOrChecklist(rel: string) {
  // Drafts and checklists are git-ignored and never published; source scans skip them.
  return /\.draft[\\/]|\.draft\.mdx$|CHECKLIST\.md$/.test(rel);
}

const targets = build
  ? [join(ROOT, ".next", "server", "app"), join(ROOT, ".next", "static")]
  : ["content", "src", "public", "scripts", "tests", ".github"].map((d) => join(ROOT, d));
const rootFiles = build
  ? []
  : readdirSync(ROOT)
      // .gitignore names the paths it keeps out of git, so it necessarily mentions them.
      .filter((n) => statSync(join(ROOT, n)).isFile() && TEXT_EXT.has(extname(n)) && n !== "pnpm-lock.yaml" && n !== ".gitignore")
      .map((n) => join(ROOT, n));

if (build && !existsSync(join(ROOT, ".next", "server", "app"))) {
  console.error("privacy-scan --build: no .next/server/app. Run `pnpm build` first.");
  process.exit(2);
}

const files = [...targets.flatMap((d) => walk(d)), ...rootFiles].filter((f) => !SELF.has(f));
const findings: string[] = [];
for (const file of files) {
  const rel = relative(ROOT, file);
  if (!build && isDraftOrChecklist(rel)) continue;
  const text = readFileSync(file, "utf8");
  for (const rule of RULES) {
    for (const m of text.matchAll(rule.re)) {
      if (ALLOW.has(m[0])) continue;
      const line = text.slice(0, m.index).split("\n").length;
      findings.push(`${rel}:${line}  ${rule.name}: ${m[0].slice(0, 80)}`);
    }
  }
}

if (findings.length) {
  console.error(`privacy-scan${build ? " --build" : ""}: ${findings.length} finding(s)\n${findings.join("\n")}`);
  console.error("\nRemove them, or add an exact false-positive string to scripts/privacy-allowlist.txt.");
  process.exit(1);
}
console.log(`privacy-scan${build ? " --build" : ""}: ${files.length} files clean.`);
