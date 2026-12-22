import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Plugin, ResolvedConfig, ViteDevServer } from "vite";
import { compile, FRAMEWORK_IMPORT, THEME_IMPORT } from "./compile";
import { extractCandidates } from "./extract";
import { inlineImports } from "./imports";
import { mask } from "./mask";
import { isInside, scan } from "./scan";
import { type SourceFiles, sourceFiles } from "./source-files";

/** `?raw`, `?url` and workers want the file as it is. */
const AS_IS = /[?&](?:raw|url|worker|sharedworker)\b/;
/** A stylesheet, or the `<style>` block of a Vue, Svelte or Astro file. */
const STYLES = /\.css(?:\?|$)|[?&]lang\.css\b/;
const DIRECTIVE = /@(?:apply|variant)(?![\w-])/;

/**
 * One copy of a stylesheet that imports Whirlwind. The same file is a separate
 * copy for each query, such as `?inline`, and for each Vite environment.
 */
type Sheet = {
  id: string;
  environment: string;
  /** Class names seen when it was last built. */
  seen: Set<string>;
  /** The files it imports, when it could not be built. Any of them may be the fix. */
  waitingFor: Set<string>;
  /** Where its class names come from. */
  sources: SourceFiles;
};

const slashes = (path: string) => path.replaceAll("\\", "/");

/**
 * The Vite plugin. A stylesheet that imports `@whirlwindcss/core` gets the
 * classes used anywhere in the project, and is updated in the browser when a
 * change brings in a new one.
 */
export default function whirlwind(): Plugin {
  let config: ResolvedConfig;
  const sheets = new Map<string, Sheet>();
  let watcher: ViteDevServer["watcher"] | undefined;

  const outDir = () => resolve(config.root, config.build.outDir);

  /** The ids of the stylesheets that a change to `file` leaves out of date. */
  const outdated = (environment: string | null, file: string, source: string): string[] => {
    const found = isInside(file, outDir()) ? [] : [...extractCandidates(source)];
    return [...sheets.values()]
      .filter((sheet) => environment === null || sheet.environment === environment)
      .filter((sheet) => sheet.waitingFor.has(slashes(file)) || (sheet.sources.has(file) && found.some((name) => !sheet.seen.has(name))))
      .map((sheet) => sheet.id);
  };

  return {
    name: "whirlwind",
    enforce: "pre",

    configResolved(resolved) {
      config = resolved;
    },

    configureServer(server) {
      watcher = server.watcher;
      // Vite 5 does not tell plugins about new files, and one may hold new classes.
      if (hasEnvironments(server)) return;
      server.watcher.on("add", (path) => {
        const file = slashes(path);
        for (const module of present(outdated(null, file, readOrEmpty(file)).map((id) => server.moduleGraph.getModuleById(id)))) {
          void server.reloadModule(module);
        }
      });
    },

    /** Vite 6 and later. Runs once for each environment. */
    async hotUpdate({ type, file, modules, read }) {
      if (type === "delete") return;
      const { environment } = this;
      const stale = present(outdated(environment.name, file, await read()).map((id) => environment.moduleGraph.getModuleById(id)));
      if (stale.length === 0) return;
      // Vite reloads the page for HTML, but only the page that was edited, and only when nothing else claims the change.
      if (file.endsWith(".html")) {
        await Promise.all(stale.map((module) => environment.reloadModule(module)));
        return;
      }
      return [...new Set([...modules, ...stale])];
    },

    /** Vite 5. Later versions use `hotUpdate` when a plugin has both. */
    async handleHotUpdate({ file, modules, read, server }) {
      const stale = present(outdated(null, file, await read()).map((id) => server.moduleGraph.getModuleById(id)));
      if (stale.length === 0) return;
      if (file.endsWith(".html")) {
        await Promise.all(stale.map((module) => server.reloadModule(module)));
        return;
      }
      return [...new Set([...modules, ...stale])];
    },

    transform(source, id) {
      if (!STYLES.test(id) || AS_IS.test(id)) return;
      const [file] = id.split("?");
      const environment = this.environment?.name ?? "";
      const key = `${environment}\0${id}`;
      const imported = new Set<string>();
      const isRoot = (css: string) => {
        const real = mask(css, { keepStrings: true });
        return FRAMEWORK_IMPORT.test(real) || THEME_IMPORT.test(real);
      };
      try {
        const css = inlineImports(source, file, (path) => {
          imported.add(slashes(path));
          this.addWatchFile(path);
        });
        if (!isRoot(css)) {
          sheets.delete(key);
          if (DIRECTIVE.test(mask(css))) {
            this.warn(
              `${file} uses @apply or @variant, which only work in the stylesheet that imports @whirlwindcss/core and the files it imports.`,
            );
          }
          return;
        }
        const sources = sourceFiles(config.root, css, file);
        for (const path of sources.empty) {
          this.warn(`@source "${path}" finds no files. Paths start from the folder of the stylesheet.`);
        }
        watcher?.add(outsideOf(config.root, sources));
        const { candidates, files } = scan(sources.files, [outDir()]);
        const code = compile(css).build(candidates);
        sheets.set(key, { id, environment, seen: candidates, waitingFor: new Set(), sources });
        if (config.command === "build" && this.meta.watchMode) for (const path of files) this.addWatchFile(path);
        return { code, map: { mappings: "" } };
      } catch (error) {
        // Not ours, so Vite says what is wrong with it.
        if (!isRoot(source)) return;
        const last = sheets.get(key);
        const sources = last?.sources ?? sourceFiles(config.root);
        sheets.set(key, { id, environment, seen: last?.seen ?? new Set(), waitingFor: imported, sources });
        throw error;
      }
    },
  };
}

/** What to watch besides the project: whole folders, and single files where only those are wanted. */
function outsideOf(root: string, { folders, files }: SourceFiles): string[] {
  const outside = folders.filter(({ path }) => !isInside(path, root));
  const deep = outside.filter(({ isDeep }) => isDeep).map(({ path }) => path);
  const shallow = outside.filter(({ isDeep }) => !isDeep).map(({ path }) => path);
  return [...deep, ...files.filter((file) => shallow.some((folder) => dirname(file) === folder))];
}

/** False in Vite 5, whatever the types say. */
const hasEnvironments = (server: ViteDevServer) => "environments" in server;

const present = <T>(items: Array<T | undefined>): T[] => items.filter((item) => item !== undefined);

function readOrEmpty(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return ""; // deleted again already
  }
}
