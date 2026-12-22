import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Compiler, compile, importsWhirlwind } from "../compile";
import { inlineImports } from "../imports";
import { definedClasses, lint } from "../lint/index";
import { mask } from "../mask";
import { isSource, listFiles } from "../scan";
import { sourceFiles } from "../source-files";
import { type ByHand, editConfig, editScripts, editStyles, unsupported } from "./edit";

export type Edit = { file: string; before: string; after: string };
export type Plan = {
  edits: Edit[];
  /** What a person has to look at, by file and line. */
  byHand: Array<ByHand & { file: string }>;
  /** Classes in the project that Whirlwind does not know, the most used first. */
  unknown: Array<{ name: string; count: number }>;
  /** Tailwind's own packages, to remove once everything works. */
  packages: string[];
  manager: "npm" | "pnpm" | "yarn" | "bun";
};

const STYLES = /\.(?:css|pcss)$/;
const CONFIG =
  /(?:^|\/)(?:(?:vite|astro|nuxt|svelte|electron\.vite|postcss)\.config\.[cm]?[jt]s|\.postcssrc(?:\.\w+)?|postcss\.config\.json)$/;
const MANIFEST = /(?:^|\/)package\.json$/;
const OLD_VERSION = "This project uses Tailwind v3. Run npx @tailwindcss/upgrade first, which is Tailwind’s own tool, then run this again.";
const NO_BUILD =
  "Nothing here seems to run Tailwind. Set up the Vite plugin, the PostCSS plugin or the command. See https://whirlwindcss.com/docs/installation/";
const LOCKS: Array<[file: string, manager: Plan["manager"]]> = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
];
const PROSE = /\.(?:md|mdx)$/;

/** Works out every change, without making any. */
export function planMigration(cwd: string): Plan {
  const hidden = readdirSync(cwd).filter((name) => name.startsWith(".postcssrc"));
  const read = (file: string) => ({ file, before: readFileSync(join(cwd, file), "utf8") });
  const files = [...listFiles(cwd), ...hidden];
  const manifests = files.filter((file) => MANIFEST.test(file)).map((file) => ({ ...read(file), json: parseManifest(cwd, file) }));
  const styles = files.filter((file) => STYLES.test(file)).map(read);
  const dependencies = manifests.flatMap(({ json }) => Object.entries({ ...json.dependencies, ...json.devDependencies }));
  if (isOld(dependencies, styles)) throw new Error(OLD_VERSION);

  const byHand: Plan["byHand"] = [];
  const edited = [
    ...styles.map(({ file, before }) => {
      const { after, byHand: found } = editStyles(before);
      byHand.push(...found.map((one) => ({ ...one, file })));
      return { file, before, after };
    }),
    ...files
      .filter((file) => CONFIG.test(file))
      .map(read)
      .map((one) => ({ ...one, after: editConfig(one.before) })),
    ...manifests.map(({ file, before }) => ({ file, before, after: editManifest(before) })),
  ];
  const edits = edited.filter(({ before, after }) => before !== after);
  const packages = [...new Set(dependencies.map(([name]) => name))].filter((name) => /^@tailwindcss\/(?:vite|postcss|cli)$/.test(name));
  if (edits.length === 0 && byHand.length === 0) {
    throw new Error(
      styles.some(({ before }) => importsWhirlwind(before))
        ? "This project already uses Whirlwind. Run npx @whirlwindcss/core check to look at its classes."
        : `Nothing here uses Tailwind v4. Run this in the folder of your project, where package.json is.`,
    );
  }
  for (const file of files.filter((name) => isSource(name) && !PROSE.test(name))) {
    const { before } = read(file);
    if (before.includes("@reference")) byHand.push(...unsupported(styleText(before)).map((one) => ({ ...one, file })));
  }
  const entry = edited.find(({ file, after }) => STYLES.test(file) && importsWhirlwind(after));
  const isBuilt = edited.some(({ file, after }) => !STYLES.test(file) && /@whirlwindcss\/core\/|\bwhirlwind\s+-/.test(after));
  if (entry && !isBuilt) byHand.push({ file: entry.file, line: 1, what: NO_BUILD });
  const tried = tryOut(cwd, edited);
  return { edits, byHand: [...byHand, ...tried.byHand], unknown: tried.unknown, packages, manager: managerOf(cwd) };
}

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

function parseManifest(cwd: string, file: string): Manifest {
  try {
    return JSON.parse(readFileSync(join(cwd, file), "utf8").replace(/^\uFEFF/, "")) ?? {};
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error instanceof Error ? error.message : error}`);
  }
}

/** Only the parts that run something. The packages stay until the project is known to work. */
function editManifest(text: string): string {
  const scripts = editScripts(text);
  // As a key with an object after it, this is PostCSS set up in package.json, not a version.
  return scripts.replace(/"@tailwindcss\/postcss"(?=\s*:\s*\{)/g, '"@whirlwindcss/core/postcss"');
}

function isOld(dependencies: Array<[string, unknown]>, styles: Array<{ before: string }>): boolean {
  const version = dependencies.find(([name]) => name === "tailwindcss")?.[1];
  if (typeof version === "string" && /^\D*[0-3]\./.test(version)) return true;
  return styles.some(({ before }) => /@tailwind\s+(?:base|components)\b/.test(mask(before)));
}

/** Everything outside <style> blocks blanked out, so line numbers stay right. */
function styleText(source: string): string {
  let out = "";
  let index = 0;
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  for (const match of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const start = match.index + match[0].indexOf(">") + 1;
    out += blank(source.slice(index, start)) + match[1];
    index = start + match[1].length;
  }
  return out + blank(source.slice(index));
}

/** Compiles the changed stylesheets, to find what would go wrong before anything is written. */
function tryOut(cwd: string, edited: Edit[]): Pick<Plan, "byHand" | "unknown"> {
  const byHand: Plan["byHand"] = [];
  const compilers: Compiler[] = [];
  const files = new Set<string>();
  for (const { file, after } of edited.filter(({ file, after }) => STYLES.test(file) && importsWhirlwind(after))) {
    try {
      const path = join(cwd, file);
      const css = inlineImports(after, path);
      compilers.push(compile(css));
      for (const source of sourceFiles(cwd, css, path).files) files.add(source);
    } catch (error) {
      byHand.push({ file, line: 1, what: `This does not compile yet. ${error instanceof Error ? error.message : error}` });
    }
  }
  const own = new Set(edited.filter(({ file }) => STYLES.test(file)).flatMap(({ after }) => [...definedClasses(after)]));
  for (const { file, after } of edited.filter(({ file }) => STYLES.test(file))) byHand.push(...sharedNames(file, after, compilers[0]));
  return { byHand, unknown: count([...files].flatMap((file) => unknownIn(file, compilers, own))) };
}

/** Classes a project defines under a name that means something in Whirlwind too. It would get both styles. */
function sharedNames(file: string, css: string, compiler: Compiler | undefined): Plan["byHand"] {
  return [...definedClasses(css)]
    .filter((name) => compiler?.utilities.additions.has(name))
    .map((name) => ({
      file,
      line: css.slice(0, css.search(new RegExp(`\\.${name}(?![\\w-])`))).split("\n").length,
      what: `Whirlwind has a class named ${name} as well, and would add its styles to yours. Rename yours.`,
    }));
}

/** Classes in a file that no stylesheet makes. A project can have several, each for its own part. */
function unknownIn(file: string, compilers: Compiler[], own: Set<string>): string[] {
  const [first, ...others] = compilers;
  if (!first || !isSource(file) || PROSE.test(file)) return [];
  return lint(readFileSync(file, "utf8"), first, (name) => own.has(name) || others.some((compiler) => compiler.knows(name)))
    .filter(({ rule }) => rule === "unknown-class")
    .map(({ message }) => message.split(" ")[0]);
}

function count(names: string[]): Plan["unknown"] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, z) => z.count - a.count || (a.name < z.name ? -1 : 1));
}

function managerOf(cwd: string): Plan["manager"] {
  for (let folder = cwd; ; folder = dirname(folder)) {
    const found = LOCKS.find(([file]) => existsSync(join(folder, file)));
    if (found) return found[1];
    if (dirname(folder) === folder) return "npm";
  }
}
