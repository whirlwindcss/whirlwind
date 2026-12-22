import { resolve } from "node:path";
import { buildStylesheet } from "./stylesheet";

export type LoaderOptions = {
  /** The folder to look for class names in. Default: where the command runs. */
  base?: string;
};

/** The part of webpack's loader interface that Turbopack has too. */
export type LoaderContext = {
  resourcePath: string;
  getOptions(): LoaderOptions | undefined;
  addDependency(file: string): void;
  addContextDependency(folder: string): void;
  emitWarning?(warning: Error): void;
};

/** The loader for Next.js, set up under `turbopack.rules` in its config. */
function whirlwind(this: LoaderContext, source: string): string {
  const { css, files, folders, warnings } = buildStylesheet(source, this.resourcePath, resolve(this.getOptions()?.base ?? ""));
  for (const text of warnings) this.emitWarning?.(new Error(text));
  for (const file of files) this.addDependency(file);
  for (const { path } of folders) this.addContextDependency(path);
  return css ?? source;
}

export default whirlwind;
