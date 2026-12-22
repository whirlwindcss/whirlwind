import { realpathSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { isInside, isSkipped, isSource, walk } from "./scan";
import { expandBraces, extractSources } from "./sources";

/** The files a stylesheet takes its class names from. */
export type SourceFiles = {
  /** Every one of them, as full paths in the same order on every system. */
  list(): string[];
  /** Whether this file is one, or would be if it existed. */
  has(file: string): boolean;
  /** The folders they are in, for watching. */
  folders: string[];
  /** The `@source` paths that find nothing, as written. */
  empty(): string[];
};

/** One path or pattern. `folder` is the part before the first wildcard. */
type Place = {
  written: string | null;
  folder: string;
  real: string;
  matches: (path: string) => boolean;
  enters: (name: string) => boolean;
};

const slashes = (path: string) => path.replaceAll("\\", "/");
const WILD = /[*?[]/;

/** Reads the `@source` rules in `css`. Their paths start from the folder of `stylesheet`. */
export function sourceFiles(cwd: string, css = "", stylesheet: string | null = null): SourceFiles {
  const from = stylesheet === null ? cwd : dirname(stylesheet);
  const { base, include, exclude } = extractSources(css).sources;
  const places = [
    ...(base === false ? [] : [place(cwd, base ?? ".", base === null ? cwd : from, null)]),
    ...include.flatMap((written) => expandBraces(written).map((path) => place(cwd, path, from, written))),
  ];
  const left = exclude.flatMap((written) => expandBraces(written).map((path) => place(cwd, path, from, written)));
  const isLeftOut = (path: string) => left.some((item) => holds(item, path));
  const listOne = (item: Place) =>
    isFile(item.folder)
      ? [item.folder]
      : [...walk(item.folder, item.folder, item.enters)].map((path) => resolve(item.folder, path)).filter((path) => item.matches(path));

  return {
    list: () => [...new Set(places.flatMap(listOne))].filter((path) => !isLeftOut(path)).sort(),
    has: (file) => places.some((item) => holds(item, file)) && !isLeftOut(file),
    folders: [...new Set(places.map((item) => (isFile(item.folder) ? dirname(item.folder) : item.folder)))],
    empty: () => [
      ...new Set(
        include.filter((written) => places.filter((item) => item.written === written).every((item) => listOne(item).length === 0)),
      ),
    ],
  };
}

/** Whether a place covers a file, whichever path a linked package is reached by. */
function holds({ folder, real, matches, enters }: Place, file: string): boolean {
  return [folder, real].some((start) => {
    if (!isInside(file, start)) return false;
    const path = slashes(resolve(file)).slice(slashes(start).length);
    const parts = path.split("/").filter(Boolean);
    return parts.every((name) => enters(name)) && matches(resolve(folder, ...parts));
  });
}

function place(cwd: string, path: string, from: string, written: string | null): Place {
  const parts = slashes(path).split("/");
  const wild = parts.findIndex((part) => WILD.test(part));
  const folder = resolve(cwd, from, (wild === -1 ? parts : parts.slice(0, wild)).join("/") || (path.startsWith("/") ? "/" : "."));
  // A folder named in the pattern is wanted, even one that is normally build output.
  const named = new Set(wild === -1 ? [] : parts.slice(wild));
  const enters = (name: string) => named.has(name) || !isSkipped(name);
  if (wild === -1) return { written, folder, real: realPath(folder), enters, matches: (file) => file === folder || isSource(file) };
  const pattern = globPattern(parts.slice(wild).join("/"));
  const matches = (file: string) => {
    const inner = slashes(file).slice(slashes(folder).length).replace(/^\//, "");
    const hit = pattern.exec(inner);
    // The pattern may stop at a folder, and then means the source files in it.
    return hit !== null && (hit[1] === undefined || isSource(file));
  };
  return { written, folder, real: realPath(folder), enters, matches };
}

/** `**` is any number of folders, `*` anything in one name. The last group is what follows a folder the pattern ends at. */
function globPattern(glob: string): RegExp {
  const source = glob.replace(/\*\*\/|\*\*|\*|\?|\[!?[^\]/]+\]|[.+^${}()|[\]\\]/g, (token) => {
    if (token === "**/") return "(?:[^/]+/)*";
    if (token === "**") return ".*";
    if (token === "*") return "[^/]*";
    if (token === "?") return "[^/]";
    if (token.length > 2) return token.replace("[!", "[^").replaceAll("\\", "\\\\");
    return `\\${token}`;
  });
  return new RegExp(`^${source}(/.*)?$`);
}

function isFile(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
}

function realPath(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    return path; // not there yet
  }
}
