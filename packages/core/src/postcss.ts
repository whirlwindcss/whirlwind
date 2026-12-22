import { resolve } from "node:path";
import type { Plugin } from "postcss";
import { buildStylesheet } from "./stylesheet";

const NAME = "@whirlwindcss/core";

export type PostcssOptions = {
  /** The folder to look for class names in. Default: where the command runs. */
  base?: string;
};

/**
 * The PostCSS plugin, for Next.js and other tools without Vite. A stylesheet
 * that imports `@whirlwindcss/core` gets the classes used in the project.
 */
function whirlwind(options: PostcssOptions = {}): Plugin {
  const base = resolve(options.base ?? "");
  return {
    postcssPlugin: NAME,
    Once(root, { result, postcss }) {
      const file = root.source?.input.file ?? null;
      const { css, files, folders, warnings } = buildStylesheet(root.toString(), file, base);
      for (const text of warnings) result.warn(text);
      const note = { plugin: NAME, parent: result.opts.from };
      // So that a change to one of them builds this again.
      for (const path of files) result.messages.push({ ...note, type: "dependency", file: path });
      for (const { path, isDeep } of folders) {
        result.messages.push({ ...note, type: "dir-dependency", dir: path, glob: isDeep ? "**/*" : "*" });
      }
      if (css === null) return;
      root.removeAll();
      root.append(postcss.parse(css, { from: file ?? undefined }));
    },
  };
}
whirlwind.postcss = true as const;

export default whirlwind;
