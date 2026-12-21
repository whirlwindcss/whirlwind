import { type Dirent, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/** Files worth reading for class names when no @source says otherwise. */
export const DEFAULT_SOURCES = "**/*.{html,htm,js,jsx,mjs,cjs,ts,tsx,mts,vue,svelte,astro,md,mdx,php,erb,liquid,twig,rs,py}";
const IGNORED = /(^|[\\/])(node_modules|\.git|\.next|\.svelte-kit|\.turbo|\.vercel|dist|build|out|coverage)([\\/]|$)/;

/**
 * Every string in `source` that could be a class name. Over-collecting is
 * fine: the compiler drops anything it does not recognise, so the scanner
 * only has to never miss a real one.
 */
export function extractCandidates(source: string, into: Set<string> = new Set()): Set<string> {
  // Quotes, whitespace and markup end a class; brackets and parentheses don't.
  for (const token of source.split(/[\s"'`<{};\\]+/)) {
    if (token.length < 2 || token.length > 200) continue;
    add(token, into);
  }
  return into;
}

function add(token: string, into: Set<string>): void {
  if (!/[a-z0-9@*!\-[]/i.test(token[0])) {
    add(token.slice(1), into);
    return;
  }
  into.add(token);
  // `flex,` `p-4.` `hidden)` at the edge of prose or code.
  const trimmed = token.replace(/[,.;:)>=]+$/, "");
  if (trimmed !== token && trimmed.length > 1) into.add(trimmed);
  // `class:flex` in Svelte, `className=p-4` in odd templates.
  const eq = token.indexOf("=");
  if (eq > 0 && !token.includes("[")) add(token.slice(eq + 1), into);
}

export type ScanResult = { candidates: Set<string>; files: string[] };

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", ".svelte-kit", ".turbo", ".vercel", "dist", "build", "out", "coverage"]);

/** Every file under `dir`, never entering dependency or build folders. */
function* walk(dir: string, root: string): Generator<string> {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return; // unreadable folder: nothing to scan there
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".") && entry.name !== ".") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(path, root);
    } else if (entry.isFile()) yield relative(root, path).replaceAll("\\", "/");
  }
}

/** Reads every matching file under `cwd`, skipping dependencies and build output. */
export function scan(cwd: string, patterns: string[] = [DEFAULT_SOURCES], exclude: string[] = []): ScanResult {
  const candidates = new Set<string>();
  const files: string[] = [];
  const globs = patterns.map((pattern) => new Bun.Glob(pattern));
  for (const file of walk(cwd, cwd)) {
    if (!globs.some((glob) => glob.match(file))) continue;
    const path = join(cwd, file);
    if (exclude.some((skip) => skip && relative(skip, path) === "")) continue;
    files.push(path);
    extractCandidates(readFileSync(path, "utf8"), candidates);
  }
  return { candidates, files };
}

export function isScannable(file: string): boolean {
  return !IGNORED.test(file) && new Bun.Glob(DEFAULT_SOURCES).match(file.replaceAll("\\", "/"));
}
