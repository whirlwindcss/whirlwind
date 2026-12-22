import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type Compiler, compile, importsWhirlwind } from "../compile";
import { inlineImports } from "../imports";
import { definedClasses, lint } from "../lint/index";
import { mask } from "../mask";
import { isSource, listFiles } from "../scan";
import { sourceFiles } from "../source-files";
import { editConfig, editManifest } from "./config";
import { type ByHand, editStyles } from "./edit";
import { leftovers } from "./leftovers";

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
  /(?:^|\/)(?:(?:vite|astro|nuxt|svelte|next|electron\.vite|postcss)\.config\.[cm]?[jt]s|\.postcssrc(?:\.\w+)?|postcss\.config\.json)$/;
const MANIFEST = /(?:^|\/)package\.json$/;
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
const SASS = /\.(?:scss|sass|less|styl)$/;
const SOURCE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/;
const NOT_TEXT = {
  line: 1,
  isBlocking: true,
  what: "This file is not saved as UTF-8, so changing it would damage it. Save it as UTF-8 first.",
} as const;

type Read = { file: string; before: string; isText: boolean };

/** Works out every change, without making any. */
export function planMigration(cwd: string): Plan {
  const read = (file: string): Read => {
    const bytes = readFileSync(join(cwd, file));
    const before = bytes.toString("utf8");
    return { file, before, isText: Buffer.from(before, "utf8").equals(bytes) };
  };
  const files = [...listFiles(cwd), ...readdirSync(cwd).filter((name) => name.startsWith(".postcssrc"))];
  const manifests = files.filter((file) => MANIFEST.test(file)).map((file) => ({ ...read(file), json: parseManifest(cwd, file) }));
  const styles = files.filter((file) => STYLES.test(file)).map(read);
  const sass = files.filter((file) => SASS.test(file)).map(read);
  refuseOld(manifests, [...styles, ...sass], files);

  const results = [
    ...styles.map((one) => ({ ...one, ...editStyles(one.before) })),
    ...files
      .filter((file) => CONFIG.test(file))
      .map(read)
      .map((one) => ({ ...one, after: editConfig(one.before), byHand: [] })),
    ...manifests.map(({ json, ...one }) => ({ ...one, ...editManifest(one.before, json) })),
  ].map((one) => (one.isText || one.before === one.after ? one : { ...one, after: one.before, byHand: [...one.byHand, NOT_TEXT] }));
  const edits = results.filter(({ before, after }) => before !== after).map(({ file, before, after }) => ({ file, before, after }));
  const sources = files.filter((file) => SOURCE.test(file) && !CONFIG.test(file));
  const byHand = [
    ...results.flatMap(({ file, byHand }) => byHand.map((one) => ({ ...one, file }))),
    ...[...sources.map(read), ...sass].flatMap(({ file, before }) => leftovers(before, SASS.test(file)).map((one) => ({ ...one, file }))),
  ];
  if (edits.length === 0 && byHand.length === 0) {
    throw new Error(
      styles.some(({ before }) => importsWhirlwind(before))
        ? "This project already uses Whirlwind. Run npx @whirlwindcss/core check to look at its classes."
        : "Nothing here uses Tailwind v4. Run this in the folder of your project, where package.json is.",
    );
  }
  const entry = results.find(({ file, after }) => STYLES.test(file) && importsWhirlwind(after));
  const isBuilt = results.some(
    ({ file, after }) => !STYLES.test(file) && /@whirlwindcss\/core\/|(?:\bwhirlwind|@whirlwindcss\/core)\s+-/.test(after),
  );
  if (entry && !isBuilt) byHand.push({ file: entry.file, line: 1, what: NO_BUILD });
  const tried = tryOut(cwd, results);
  const names = manifests.flatMap(({ json }) => versions(json)).map(([name]) => name);
  const packages = [...new Set(names)].filter((name) => /^@tailwindcss\/(?:vite|postcss|cli|turbopack)$/.test(name));
  return { edits, byHand: [...byHand, ...tried.byHand], unknown: tried.unknown, packages, manager: managerOf(cwd) };
}

type Manifest = { dependencies?: Record<string, unknown>; devDependencies?: Record<string, unknown>; scripts?: unknown };

const versions = ({ dependencies, devDependencies }: Manifest) => Object.entries({ ...dependencies, ...devDependencies });

function parseManifest(cwd: string, file: string): Manifest {
  try {
    return JSON.parse(readFileSync(join(cwd, file), "utf8").replace(/^\uFEFF/, "")) ?? {};
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error instanceof Error ? error.message : error}`);
  }
}

/** Stops at Tailwind v3, in any part of a monorepo. Its class names and config need Tailwind's own tool. */
function refuseOld(manifests: Array<{ file: string; json: Manifest }>, styles: Read[], files: string[]): void {
  const listed = manifests.find(({ json }) =>
    versions(json).some(([name, version]) => name === "tailwindcss" && /^\D*[0-3](?:\D|$)/.test(String(version))),
  );
  const written = styles.find(({ before }) => /@tailwind\s+(?:base|components)\b/.test(mask(before)));
  const isNew = styles.some(({ before }) => /@import\s+(?:url\()?["']tailwindcss/.test(before) || importsWhirlwind(before));
  // A version such as "catalog:" says nothing, but only v3 needs this file.
  const config = isNew ? undefined : files.find((file) => /(?:^|\/)tailwind\.config\.[cm]?[jt]s$/.test(file));
  const found = listed?.file ?? written?.file ?? config;
  if (found)
    throw new Error(`${found} uses Tailwind v3. Run npx @tailwindcss/upgrade first, which is Tailwind’s own tool, then run this again.`);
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
