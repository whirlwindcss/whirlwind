import { compile, importsWhirlwind } from "./compile";
import { inlineImports } from "./imports";
import { mask } from "./mask";
import { isInside, scan } from "./scan";
import { type SourceFiles, sourceFiles } from "./source-files";

const DIRECTIVE = /@(?:apply|variant)(?![\w-])/;

export type Built = {
  /** The finished CSS, or null for a stylesheet that is not ours. */
  css: string | null;
  /** Files whose changes matter to it. */
  files: string[];
  /** Folders where a new file matters. */
  folders: Array<{ path: string; isDeep: boolean }>;
  warnings: string[];
};

/** Builds one stylesheet for a bundler. `base` is where to look for classes. */
export function buildStylesheet(source: string, file: string | null, base: string): Built {
  const imported: string[] = [];
  const css = read(source, file, imported);
  if (!importsWhirlwind(css)) {
    const text = "@apply and @variant only work in the stylesheet that imports @whirlwindcss/core and the files it imports.";
    return { css: null, files: [], folders: [], warnings: DIRECTIVE.test(mask(css)) ? [text] : [] };
  }
  const sources = sourceFiles(base, css, file);
  return {
    css: compile(css).build(scan(sources.files).candidates),
    files: [...imported, ...sources.files],
    folders: outermost(sources.folders),
    warnings: sources.empty.map((path) => `@source "${path}" finds no files. Paths start from the folder of the stylesheet.`),
  };
}

/** The stylesheet with its own imports written in. */
function read(source: string, file: string | null, imported: string[]): string {
  if (file === null) return source;
  try {
    return inlineImports(source, file, (path) => imported.push(path));
  } catch (error) {
    if (importsWhirlwind(source)) throw error;
    return source; // Not ours. Whatever reads it next knows its imports, or says what is wrong.
  }
}

/** Each folder once, without those inside another that is watched whole. */
function outermost(folders: SourceFiles["folders"]): Built["folders"] {
  const deep = new Set(folders.filter(({ isDeep }) => isDeep).map(({ path }) => path));
  return [...new Set(folders.map(({ path }) => path))]
    .filter((path) => ![...deep].some((other) => other !== path && isInside(path, other)))
    .map((path) => ({ path, isDeep: deep.has(path) }));
}
