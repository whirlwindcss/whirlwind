import { type Dirent, readdirSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";

/** Files worth reading for class names when no @source says otherwise. */
const SOURCE = /\.(?:html|htm|js|jsx|mjs|cjs|ts|tsx|mts|vue|svelte|astro|md|mdx|php|erb|liquid|twig|rs|py)$/;
export const isSource = (path: string): boolean => SOURCE.test(path);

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

/** Whether `path` is `folder` itself or something in it. */
export function isInside(path: string, folder: string): boolean {
  const way = relative(folder, path);
  return way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

export type ScanResult = { candidates: Set<string>; files: string[] };

/** Dependencies and build output. Anything starting with a dot is skipped too. */
const SKIP_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage"]);
/** Notes for AI tools. They name classes to explain them, and nobody visits them. */
const SKIP_FILES = new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md", "SKILL.md"]);
const isSkipped = (name: string) => name.startsWith(".") || SKIP_DIRS.has(name) || SKIP_FILES.has(name);

/** Whether a scan of `root` would read this file. */
export function isScanned(file: string, root: string): boolean {
  return isSource(file) && isInside(file, root) && !relative(root, file).split(/[\\/]/).some(isSkipped);
}

/** Every file under `dir`, never entering dependency or build folders. */
function* walk(dir: string, root: string): Generator<string> {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return; // unreadable folder: nothing to scan there
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!isSkipped(entry.name)) yield* walk(path, root);
    } else if (entry.isFile() && !isSkipped(entry.name)) yield relative(root, path).replaceAll("\\", "/");
  }
}

/** Every file under `cwd` that is not a dependency, build output or hidden. Paths are relative, with forward slashes. */
export const listFiles = (cwd: string): string[] => [...walk(cwd, cwd)];

/** Reads every source file under `cwd`, skipping dependencies, build output and the files or folders in `exclude`. */
export function scan(cwd: string, exclude: string[] = []): ScanResult {
  const candidates = new Set<string>();
  const files: string[] = [];
  for (const file of walk(cwd, cwd)) {
    if (!isSource(file)) continue;
    const path = join(cwd, file);
    if (exclude.some((skip) => skip && isInside(path, skip))) continue;
    try {
      extractCandidates(readFileSync(path, "utf8"), candidates);
      files.push(path);
    } catch {
      // Deleted or locked since the folder was listed: nothing to read.
    }
  }
  return { candidates, files };
}
