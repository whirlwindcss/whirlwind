import { join, relative, resolve } from "node:path";
import { type Compiler, compile } from "../compile";
import { inlineImports } from "../imports";
import { definedClasses } from "../lint/index";
import { mask } from "../mask";
import { isInside, listFiles } from "../scan";
import { type SourceFiles, sourceFiles } from "../source-files";
import { readText } from "./shared";

/** What a check needs to know about a project: its compiled stylesheet and the classes it defines itself. */
export type Project = { compiler: Compiler; stylesheet: string | null; isOwn: (name: string) => boolean; files: SourceFiles };

const STYLES = /\.(?:css|scss|sass|less|pcss)$/;
const ENTRY = /@import\s+["']@whirlwindcss\/core["']/;
/** What a project with no stylesheet of its own is checked against. */
const EVERYTHING = '@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;';

/** Reads the stylesheet named, or finds the one that imports Whirlwind. */
export function readProject(cwd: string, input?: string): Project {
  const sheets = listFiles(cwd)
    .filter((file) => STYLES.test(file))
    .map((file) => ({ file, text: readText(join(cwd, file)) }));
  const found = input
    ? [relative(cwd, resolve(input))]
    : sheets.filter(({ text }) => ENTRY.test(mask(text, { keepStrings: true }))).map(({ file }) => file);
  if (found.length > 1) throw new Error(`Several stylesheets import Whirlwind. Pick one with -i: ${found.join(", ")}`);
  const [stylesheet = null] = found;
  const path = stylesheet === null ? null : join(cwd, stylesheet);
  const css = path === null ? EVERYTHING : inlineImports(readText(path), path);
  const files = sourceFiles(cwd, css, path);
  // Packages named with @source bring stylesheets of their own.
  const beside = files.folders
    .filter((folder) => !isInside(folder, cwd))
    .flatMap((folder) => listFiles(folder).map((file) => join(folder, file)))
    .filter((file) => STYLES.test(file));
  const own = new Set([...sheets.map(({ text }) => text), ...beside.map(readText)].flatMap((text) => [...definedClasses(text)]));
  return { compiler: compile(css), stylesheet, isOwn: (name) => own.has(name), files };
}
