// Receipts: every headline number on the site is read from a vendored source file at build
// time and links back to the exact file, commit and line it came from.

import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

const DATA_DIR = path.join(process.cwd(), "content", "data");

const Manifest = z.object({
  set: z.string(),
  /** GitHub repo and commit the files come from. Sets built from other public pages omit both. */
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/).optional(),
  commit: z.string().regex(/^[0-9a-f]{40}$/).optional(),
  /** Where the set comes from, when it isn't a single repo. */
  origin: z.object({ label: z.string(), url: z.url() }).optional(),
  note: z.string(),
  files: z.record(
    z.string(),
    z.object({
      path: z.string(),
      file: z.string(),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
      source_sha256: z.string().regex(/^[0-9a-f]{64}$/),
      source_file: z.string().optional(),
      derived: z.string().optional(),
      /** Direct link for sources that aren't a file in the set's repo (e.g. a pull request). */
      url: z.url().optional(),
      url_label: z.string().optional(),
      /** Source line per JSON Pointer, for derived files whose lines can't be computed. */
      lines: z.record(z.string(), z.number().int().positive()).optional(),
    }),
  ),
}).refine((m) => (m.repo && m.commit) || Object.values(m.files).every((f) => f.url), {
  message: "a set without repo and commit needs a url on every file",
});
export type Manifest = z.infer<typeof Manifest>;

type Loaded = { manifest: Manifest; key: string; text: string; json: unknown; sourceText?: string };

const cache = new Map<string, Loaded>();

export function listSets(): string[] {
  return fs
    .readdirSync(DATA_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(DATA_DIR, d.name, "manifest.json")))
    .map((d) => d.name);
}

export function readManifest(set: string): Manifest {
  const file = path.join(DATA_DIR, set, "manifest.json");
  if (!fs.existsSync(file)) throw new Error(`Unknown receipts set "${set}" (no ${file})`);
  return Manifest.parse(JSON.parse(fs.readFileSync(file, "utf8")));
}

/** Loads "set/key", e.g. "xploremore/search". */
export function loadSource(src: string): Loaded {
  const hit = cache.get(src);
  if (hit) return hit;
  const [set, key, ...rest] = src.split("/");
  if (!set || !key || rest.length) throw new Error(`Receipt src must look like "set/key", got "${src}"`);
  const manifest = readManifest(set);
  const entry = manifest.files[key];
  if (!entry) throw new Error(`Receipt "${src}": no "${key}" in ${set}/manifest.json (have: ${Object.keys(manifest.files).join(", ")})`);
  const text = fs.readFileSync(path.join(DATA_DIR, set, entry.file), "utf8");
  const sourceText = entry.source_file ? fs.readFileSync(path.join(DATA_DIR, set, entry.source_file), "utf8") : undefined;
  const loaded = { manifest, key, text, json: JSON.parse(text), sourceText };
  cache.set(src, loaded);
  return loaded;
}

// ---------------------------------------------------------------------------------------
// JSON Pointer (RFC 6901). Keys in these files contain dots and spaces ("0.80",
// "prior_scorer (no fitting)"), so dot-paths would be ambiguous.

export function parsePointer(pointer: string): string[] {
  if (pointer === "") return [];
  if (!pointer.startsWith("/")) throw new Error(`JSON Pointer must start with "/": "${pointer}"`);
  return pointer
    .slice(1)
    .split("/")
    .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"));
}

export function resolvePointer(json: unknown, pointer: string): unknown {
  let cur: unknown = json;
  for (const seg of parsePointer(pointer)) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9]\d*)$/.test(seg)) return undefined;
      cur = cur[Number(seg)];
    } else if (cur && typeof cur === "object") {
      cur = Object.prototype.hasOwnProperty.call(cur, seg) ? (cur as Record<string, unknown>)[seg] : undefined;
    } else {
      return undefined;
    }
  }
  return cur;
}

/**
 * Line number (1-based) where the value at `pointer` starts in a JSON text, found by a
 * small scanner that tracks the path while it walks. Returns null if not present.
 */
export function pointerLine(text: string, pointer: string): number | null {
  const target = parsePointer(pointer);
  const trail: string[] = [];
  let i = 0;
  let line = 1;
  let found: number | null = null;

  const ws = () => {
    while (i < text.length) {
      const c = text[i];
      if (c === "\n") line++;
      else if (c !== " " && c !== "\t" && c !== "\r") break;
      i++;
    }
  };
  const str = (): string => {
    let out = "";
    i++; // opening quote
    while (i < text.length && text[i] !== '"') {
      if (text[i] === "\\") {
        const n = text[i + 1]!;
        if (n === "u") {
          out += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16));
          i += 6;
          continue;
        }
        out += ({ n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" } as Record<string, string>)[n] ?? n;
        i += 2;
        continue;
      }
      out += text[i];
      i++;
    }
    i++; // closing quote
    return out;
  };
  const atTarget = () => trail.length === target.length && trail.every((s, k) => s === target[k]);

  const value = (): void => {
    ws();
    if (found === null && atTarget()) found = line;
    const c = text[i];
    if (c === "{") {
      i++;
      ws();
      if (text[i] === "}") {
        i++;
        return;
      }
      for (;;) {
        ws();
        const k = str();
        ws();
        i++; // colon
        trail.push(k);
        value();
        trail.pop();
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        i++; // closing brace
        return;
      }
    }
    if (c === "[") {
      i++;
      ws();
      if (text[i] === "]") {
        i++;
        return;
      }
      for (let idx = 0; ; idx++) {
        trail.push(String(idx));
        value();
        trail.pop();
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        i++; // closing bracket
        return;
      }
    }
    if (c === '"') {
      str();
      return;
    }
    while (i < text.length && !",}] \t\r\n".includes(text[i]!)) i++;
  };

  value();
  return found;
}

/** For tables parsed from markdown: line of the row `| <metric> |` under `### <tool> (...)`. */
function markdownRowLine(md: string, segments: string[]): number | null {
  const [tool, , metric] = segments;
  if (!tool || !metric) return null;
  const lines = md.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim().startsWith(`### ${tool} (`));
  if (start < 0) return null;
  for (let k = start + 1; k < lines.length; k++) {
    if (lines[k]!.startsWith("### ")) break;
    if (lines[k]!.trim().startsWith(`| ${metric} |`)) return k + 1;
  }
  return null;
}

export type Receipt = {
  value: unknown;
  url: string;
  label: string;
};

/** Resolves a value and the permalink to where it lives. Throws (failing the build) if missing. */
export function receipt(src: string, pointer: string): Receipt {
  const { manifest, key, text, json, sourceText } = loadSource(src);
  const value = resolvePointer(json, pointer);
  if (value === undefined) throw new Error(`Receipt "${src}" has nothing at JSON Pointer "${pointer}"`);
  const entry = manifest.files[key]!;
  if (entry.url) return { value, url: entry.url, label: entry.url_label ?? entry.url };
  const line =
    entry.lines?.[pointer] ??
    (entry.derived
      ? sourceText
        ? markdownRowLine(sourceText, parsePointer(pointer))
        : null
      : pointerLine(text, pointer));
  const url = `https://github.com/${manifest.repo}/blob/${manifest.commit}/${entry.path}${line ? `#L${line}` : ""}`;
  const label = `${entry.path}${line ? `, line ${line}` : ""} at ${manifest.repo}@${manifest.commit!.slice(0, 7)}`;
  return { value, url, label };
}

export function numberAt(src: string, pointer: string): { value: number; url: string; label: string } {
  const r = receipt(src, pointer);
  if (typeof r.value !== "number" || !Number.isFinite(r.value)) {
    throw new Error(`Receipt "${src}" at "${pointer}" is not a finite number: ${JSON.stringify(r.value)}`);
  }
  return { ...r, value: r.value };
}

// ---------------------------------------------------------------------------------------
// formatting

export type NumberFormat = {
  digits?: number;
  percent?: boolean;
  signed?: boolean;
  scale?: number;
  /** Appended after a non-breaking space, e.g. "ms". */
  unit?: string;
  /** Appended directly, e.g. "%" for values that are already percentages. */
  suffix?: string;
};

const MINUS = "−";

export function formatNumber(raw: number, f: NumberFormat = {}): string {
  let v = raw * (f.scale ?? 1);
  if (f.percent) v *= 100;
  const digits = f.digits ?? (f.percent ? 1 : Number.isInteger(v) ? 0 : 3);
  let s = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const negative = v < 0 && Number(s.replace(/,/g, "")) !== 0;
  if (negative) s = MINUS + s;
  else if (f.signed && v > 0 && Number(s.replace(/,/g, "")) !== 0) s = "+" + s;
  if (f.percent) s += "%";
  if (f.suffix) s += f.suffix;
  if (f.unit) s += ` ${f.unit}`;
  return s;
}
