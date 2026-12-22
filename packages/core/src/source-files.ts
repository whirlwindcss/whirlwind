import { type Dirent, existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { isInside, isSkipped, isSource, SOURCE_NOTES as NOTES } from "./scan";
import { expandBraces, extractSources } from "./sources";

/** A folder to watch. When it is not deep, only what is directly in it counts. */
export type Folder = { path: string; isDeep: boolean };

/** The files a stylesheet takes its class names from. */
export type SourceFiles = {
  /** Every one of them, as full paths in the same order on every system. */
  files: string[];
  /** Whether this file is one, or would be if it existed. */
  has(file: string): boolean;
  folders: Folder[];
  /** The `@source` paths that find nothing, as written. */
  empty: string[];
  /** Stylesheets in the folders named with `@source`. */
  styles: string[];
};

/** One path or pattern. `folder` is the part before the first wildcard. */
type Place = {
  written: string | null;
  folder: string;
  /** The same folder without links, which is how its files are listed. */
  real: string;
  isDeep: boolean;
  /** Whether a path inside `folder` is wanted. */
  matches(path: string): boolean;
  /** Whether to look inside a folder, or at a file, given its path inside `folder`. */
  enters(parts: string[]): boolean;
};
/** A link met on the way, and where it leads. */
type Link = { place: Place; parts: string[]; real: string };

const STYLES = /\.(?:css|scss|sass|less|pcss)$/;
const WILD = /[*?[]/;
const slashes = (path: string) => path.replaceAll("\\", "/");

/** Reads the `@source` rules in `css`. Their paths start from the folder of `stylesheet`. */
export function sourceFiles(cwd: string, css = "", stylesheet: string | null = null): SourceFiles {
  const from = stylesheet === null ? cwd : dirname(stylesheet);
  const { base, include, exclude } = extractSources(css).sources;
  const each = (written: string, isExclusion = false) =>
    expandBraces(written).map((path) => placeOf({ cwd, path, from, written, isExclusion }));
  const project = base === null ? [projectPlace(cwd)] : base === false ? [] : [placeOf({ cwd, path: base, from, written: null })];
  const places = [...project, ...include.flatMap((written) => each(written))];
  const left = exclude.flatMap((written) => each(written, true));

  const walked = places.map((place) => ({ place, ...walkPlace(place, cwd) }));
  const links = walked.flatMap((one) => one.links);
  const isLeftOut = (path: string) => left.some((place) => holds(place, path));
  const found = (written: string) => walked.some(({ place, files }) => place.written === written && files.length > 0);
  return {
    files: [...new Set(walked.flatMap(({ files }) => files))].filter((path) => !isLeftOut(path)).sort(),
    has: (file) => (places.some((place) => holds(place, file)) || links.some((link) => holdsLinked(link, file))) && !isLeftOut(file),
    folders: [...places.map(watched), ...links.map(({ real }) => ({ path: real, isDeep: true }))],
    empty: [...new Set(include)].filter((written) => !found(written)),
    styles: [...new Set(walked.filter(({ place }) => place.written !== null).flatMap(({ styles }) => styles))],
  };
}

/** One file is watched through its folder, since editors often replace a file instead of writing to it. */
const watched = ({ real, isDeep }: Place): Folder => (isFile(real) ? { path: dirname(real), isDeep: false } : { path: real, isDeep });

const projectPlace = (cwd: string): Place => ({
  written: null,
  folder: cwd,
  real: cwd,
  isDeep: true,
  matches: isSource,
  enters: (parts) => !isSkipped(parts.at(-1) ?? ""),
});

type Written = { cwd: string; path: string; from: string; written: string | null; isExclusion?: boolean };

function placeOf({ cwd, path, from, written, isExclusion = false }: Written): Place {
  const parts = slashes(path).split("/");
  const wild = firstWild(parts, from);
  const folder = resolve(from, parts.slice(0, wild).join("/") || (path.startsWith("/") ? "/" : "."));
  const rest = parts.slice(wild).filter((part) => part !== "" && part !== ".");
  const isWanted = isExclusion ? () => true : isSource;
  // A package is mostly its build output. A neighbor in the same repository has its source as well.
  const isPackage = slashes(folder).includes("/node_modules/") || parts.includes("node_modules");
  const isUsual = (name: string) => isExclusion || (isPackage ? !/^\.|^node_modules$/.test(name) && !NOTES.has(name) : !isSkipped(name));
  const at = { written, folder, real: realPath(folder, cwd) };
  if (rest.length === 0) {
    return { ...at, isDeep: true, matches: (inner) => inner === "" || isWanted(inner), enters: (inner) => isUsual(inner.at(-1) ?? "") };
  }
  const pattern = regex(rest.join("/"), "(/.*)?", written ?? path);
  const deepFrom = rest.indexOf("**");
  const levels = (deepFrom === -1 ? rest : rest.slice(0, deepFrom)).map((part) => regex(part, "", written ?? path));
  // `*.html` can only be files. `*` may be folders, which stand for the files in them.
  const isDeep = deepFrom !== -1 || !/\.[^/]*$/.test(rest.at(-1) ?? "") || isExclusion;
  const enters = (inner: string[]) => {
    const name = inner.at(-1) ?? "";
    const level = levels[inner.length - 1];
    if (level) return level.test(name) && (rest[inner.length - 1] === name || isUsual(name));
    // A folder named in the pattern is wanted, even one that is normally build output.
    return isDeep && (rest.includes(name) || isUsual(name));
  };
  // The pattern may stop at a folder, and then means the source files in it.
  const matches = (inner: string) => {
    const hit = pattern.exec(inner);
    return hit !== null && (hit[1] === undefined || isWanted(inner));
  };
  return { ...at, isDeep, matches, enters };
}

/** Where a pattern starts. Routes have names like `[slug]`, so a part that is there as written is no pattern. */
function firstWild(parts: string[], from: string): number {
  const index = parts.findIndex((part, at) => WILD.test(part) && !existsSync(resolve(from, parts.slice(0, at + 1).join("/"))));
  return index === -1 ? parts.length : index;
}

/** `**` is any number of folders, `*` anything in one name. */
function regex(glob: string, ending: string, written: string): RegExp {
  const source = glob.replace(/\*\*\/|\*\*|\*|\?|\[!?[^\]/]+\]|[.+^${}()|[\]\\]/g, (token) => {
    if (token === "**/") return "(?:[^/]+/)*";
    if (token === "**") return ".*";
    if (token === "*") return "[^/]*";
    if (token === "?") return "[^/]";
    if (token.length > 2) return token.replace("[!", "[^").replaceAll("\\", "\\\\");
    return `\\${token}`;
  });
  try {
    return new RegExp(`^${source}${ending}$`);
  } catch {
    throw new Error(`@source ${written}: cannot read this pattern. Check the part in [ ].`);
  }
}

function walkPlace(place: Place, cwd: string): { files: string[]; styles: string[]; links: Link[] } {
  const files: string[] = [];
  const styles: string[] = [];
  const links: Link[] = [];
  if (isFile(place.real)) return { files: place.matches("") ? [place.real] : [], styles, links };
  // Links can lead back to where they are.
  const seen = new Set<string>([place.real]);
  const read = (folder: string, above: string[]): void => {
    for (const entry of entriesOf(folder)) {
      const parts = [...above, entry.name];
      if (!place.enters(parts)) continue;
      const path = join(folder, entry.name);
      // The project itself is read without following links, so nothing in it is read twice.
      if (entry.isSymbolicLink() && place.written !== null) {
        const real = realPath(path, cwd);
        if (isFile(real)) add(real, parts);
        else if (!seen.has(real)) {
          seen.add(real);
          links.push({ place, parts, real });
          read(real, parts);
        }
      } else if (entry.isDirectory()) read(path, parts);
      else if (entry.isFile()) add(path, parts);
    }
  };
  const add = (path: string, parts: string[]) => {
    if (place.matches(parts.join("/"))) files.push(path);
    if (STYLES.test(path)) styles.push(path);
  };
  read(place.real, []);
  return { files, styles, links };
}

function entriesOf(folder: string): Dirent[] {
  try {
    return readdirSync(folder, { withFileTypes: true });
  } catch {
    return []; // not there, or not ours to read
  }
}

/** The steps from a folder to a file in it, or null when it is somewhere else. */
const stepsTo = (file: string, folder: string): string[] | null =>
  isInside(file, folder) ? slashes(relative(folder, file)).split("/").filter(Boolean) : null;

const covers = (place: Place, parts: string[]) =>
  parts.every((_, index) => place.enters(parts.slice(0, index + 1))) && place.matches(parts.join("/"));

/** Whether a place covers a file, whichever path a linked package is reached by. */
function holds(place: Place, file: string): boolean {
  return [place.folder, place.real].some((folder) => {
    const parts = stepsTo(file, folder);
    return parts !== null && covers(place, parts);
  });
}

function holdsLinked({ place, parts, real }: Link, file: string): boolean {
  const inner = stepsTo(file, real);
  return inner !== null && covers(place, [...parts, ...inner]);
}

function isFile(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
}

/** A path without links, and in the letter case it has on disk. Written from `cwd` when it is in there. */
function realPath(path: string, cwd: string): string {
  try {
    const real = realpathSync.native(path);
    const home = realpathSync.native(cwd);
    return isInside(real, home) ? resolve(cwd, relative(home, real)) : real;
  } catch {
    // Not there yet. The folders above it may be.
    return dirname(path) === path ? path : join(realPath(dirname(path), cwd), basename(path));
  }
}
