import { type Dirent, readdirSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { extractCandidates } from "./extract";

/** Files worth reading for class names when no @source says otherwise. */
const SOURCE = /\.(?:html|htm|js|jsx|mjs|cjs|ts|tsx|mts|vue|svelte|astro|md|mdx|php|erb|liquid|twig|rs|py)$/;
export const isSource = (path: string): boolean => SOURCE.test(path);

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
export const isSkipped = (name: string) => name.startsWith(".") || SKIP_DIRS.has(name) || SKIP_FILES.has(name);

/** Every file under `dir`, never entering dependency or build folders. `enters` can make exceptions, by name. */
export function* walk(dir: string, root: string, enters = (name: string) => !isSkipped(name)): Generator<string> {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return; // unreadable folder: nothing to scan there
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (enters(entry.name)) yield* walk(path, root, enters);
    } else if (entry.isFile() && enters(entry.name)) yield relative(root, path).replaceAll("\\", "/");
  }
}

/** Every file under `cwd` that is not a dependency, build output or hidden. Paths are relative, with forward slashes, in the same order on every system. */
export const listFiles = (cwd: string): string[] => [...walk(cwd, cwd)].sort();

/** Reads the class names in `paths`, skipping the files or folders in `exclude`. */
export function scan(paths: string[], exclude: string[] = []): ScanResult {
  const candidates = new Set<string>();
  const files: string[] = [];
  for (const path of paths) {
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
