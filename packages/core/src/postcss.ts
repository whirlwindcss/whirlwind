import type { Plugin, Result } from "postcss";
import { compile, importsWhirlwind } from "./compile";
import { inlineImports } from "./imports";
import { mask } from "./mask";
import { isInside, scan } from "./scan";
import { type SourceFiles, sourceFiles } from "./source-files";

const NAME = "@whirlwindcss/core";
const DIRECTIVE = /@(?:apply|variant)(?![\w-])/;

export type PostcssOptions = {
  /** The folder to look for class names in. Default: where the command runs. */
  base?: string;
};

/**
 * The PostCSS plugin, for Next.js and other tools without Vite. A stylesheet
 * that imports `@whirlwindcss/core` gets the classes used in the project.
 */
function whirlwind({ base = process.cwd() }: PostcssOptions = {}): Plugin {
  return {
    postcssPlugin: NAME,
    Once(root, { result, postcss }) {
      const file = root.source?.input.file ?? null;
      const source = root.toString();
      const imported: string[] = [];
      const css = read(source, file, imported);
      if (!importsWhirlwind(css)) {
        if (DIRECTIVE.test(mask(css))) {
          result.warn("@apply and @variant only work in the stylesheet that imports @whirlwindcss/core and the files it imports.");
        }
        return;
      }
      const sources = sourceFiles(base, css, file);
      report(result, base, imported, sources);
      const built = compile(css).build(scan(sources.files).candidates);
      root.removeAll();
      root.append(postcss.parse(built, { from: file ?? undefined }));
    },
  };
}
whirlwind.postcss = true as const;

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

/** Says which files a change to matters, so the bundler builds again. */
function report(result: Result, base: string, imported: string[], { files, folders, empty }: SourceFiles): void {
  const parent = result.opts.from;
  const add = (message: Record<string, string>) => result.messages.push({ plugin: NAME, parent, type: "dependency", ...message });
  for (const file of [...imported, ...files]) add({ file });
  const deep = [...new Set(folders.filter(({ isDeep }) => isDeep).map(({ path }) => path))];
  for (const dir of deep) {
    if (deep.some((other) => other !== dir && isInside(dir, other))) continue;
    add({ type: "dir-dependency", dir, ...(dir === base ? { glob: "**/*" } : {}) });
  }
  for (const path of empty) result.warn(`@source "${path}" finds no files. Paths start from the folder of the stylesheet.`);
}

export default whirlwind;
