import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { isInside } from "./scan";

/** Read by the compiler or by nobody. */
const NOT_OURS = /^(?:@whirlwindcss\/core|tailwindcss)(?:\/|$)/;
const NAME = /^((?:@[\w.-]+\/)?[\w-][\w.-]*)(?:\/(.+))?$/;
/** What a package may call its stylesheet, the most exact first. */
const CONDITIONS = ["style", "import", "default"];

/** The stylesheet an import such as `tw-animate-css` or `shadcn/tailwind.css` means, or null. */
export function packageCss(written: string, from: string): string | null {
  const [, name, path] = NAME.exec(written) ?? [];
  if (!name || NOT_OURS.test(written)) return null;
  const folder = findPackage(name, from);
  if (!folder) return null;
  const options = candidates(readPackage(folder), path);
  for (const option of options) {
    const file = resolve(folder, option);
    if (file.endsWith(".css") && isInside(file, folder) && existsSync(file)) return realpathSync(file);
  }
  return null;
}

function findPackage(name: string, from: string): string | null {
  for (let folder = from; ; folder = dirname(folder)) {
    const found = join(folder, "node_modules", name);
    if (existsSync(join(found, "package.json"))) return found;
    if (dirname(folder) === folder) return null;
  }
}

type Package = { exports?: unknown; style?: unknown; main?: unknown };

function readPackage(folder: string): Package {
  try {
    const read: unknown = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
    return typeof read === "object" && read !== null ? read : {};
  } catch {
    return {}; // Not something npm would install. Whatever reads the import next can say so.
  }
}

function candidates({ exports, style, main }: Package, path: string | undefined): string[] {
  if (exports !== undefined && exports !== null) {
    const found = exported(exports, path ? `./${path}` : ".");
    return found ? [found] : [];
  }
  if (path) return [path, `${path}.css`];
  return [style, main, "index.css"].filter((option) => typeof option === "string");
}

/** Looks a path up in the `exports` of a package.json. */
function exported(exports: unknown, path: string): string | null {
  const isMap = isRecord(exports) && Object.keys(exports).some((key) => key.startsWith("."));
  if (!isMap) return path === "." ? pick(exports) : null;
  if (path in exports) return pick(exports[path]);
  // The most exact pattern wins, as in Node.
  const patterns = Object.entries(exports).sort(([a], [z]) => z.indexOf("*") - a.indexOf("*"));
  for (const [key, target] of patterns) {
    const [before, after] = key.split("*");
    if (after === undefined || !path.startsWith(before) || !path.endsWith(after)) continue;
    return pick(target)?.replaceAll("*", path.slice(before.length, path.length - after.length)) ?? null;
  }
  return null;
}

function pick(target: unknown): string | null {
  if (typeof target === "string") return target;
  if (Array.isArray(target)) return target.map(pick).find((found) => found !== null) ?? null;
  if (!isRecord(target)) return null;
  for (const condition of CONDITIONS) {
    const found = condition in target ? pick(target[condition]) : null;
    if (found) return found;
  }
  return null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
