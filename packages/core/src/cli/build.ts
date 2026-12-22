import { existsSync, type FSWatcher, watch } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { type Compiler, compile } from "../compile";
import { inlineImports } from "../imports";
import { minify } from "../minify";
import { isInside, scan } from "../scan";
import { type Folder, sourceFiles } from "../source-files";
import { fail, readText } from "./shared";

export type BuildOptions = { input?: string; output?: string; watch?: boolean; minify?: boolean; cwd: string };

/** How long to wait after a save, so files saved together are read together. */
const SETTLE_MS = 30;
const DEFAULT_INPUT = '@import "@whirlwindcss/core";';

/** The folder, or the nearest one above it that exists, so a folder made later is noticed. */
function orAbove({ path, isDeep }: Folder): Folder {
  let folder = path;
  while (!existsSync(folder) && dirname(folder) !== folder) folder = dirname(folder);
  return { path: folder, isDeep: isDeep && folder === path };
}

/** Compiles once, then again on every change when watching. */
export async function build(options: BuildOptions): Promise<void> {
  const { cwd } = options;
  const inputPath = options.input ? resolve(options.input) : null;
  const outputPath = options.output ? resolve(options.output) : null;
  const readInput = () => (inputPath ? inlineImports(readText(inputPath), inputPath) : DEFAULT_INPUT);

  let source = readInput();
  let sources = sourceFiles(cwd, source, inputPath);
  const scanSources = () => scan(sources.files, [outputPath ?? ""]);
  const warnEmpty = () => {
    for (const path of sources.empty) {
      console.error(`whirlwind  warning  @source "${path}" finds no files. Paths start from the folder of the stylesheet.`);
    }
  };
  let compiler: Compiler = compile(source);
  const { files, ...scanned } = scanSources();
  let candidates = scanned.candidates;
  /** True while the input has a mistake that has already been reported. */
  let broken = false;
  const warned = new Set<string>();

  const watchers = new Map<string, FSWatcher>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = Promise.resolve();
  const onChange = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      running = running.then(refresh);
    }, SETTLE_MS);
  };
  /** The project, and the folders outside it that `@source` names now. */
  function watchFolders(): void {
    const outside = sources.folders.filter(({ path }) => !isInside(path, cwd) || /[\\/]node_modules[\\/]/.test(relative(cwd, path)));
    const wanted = new Map([{ path: cwd, isDeep: true }, ...outside.map(orAbove)].map((folder) => [JSON.stringify(folder), folder]));
    for (const [key, watcher] of watchers) {
      if (wanted.has(key)) continue;
      watcher.close();
      watchers.delete(key);
    }
    for (const [key, { path, isDeep }] of wanted) {
      if (watchers.has(key)) continue;
      const watcher = watch(path, { recursive: isDeep }, onChange);
      // A watched folder can be deleted. The next change finds what is there then.
      watcher.on("error", () => {
        watcher.close();
        watchers.delete(key);
        onChange();
      });
      watchers.set(key, watcher);
    }
  }

  /** Misspelt classes inside groups. Only warnings with a fix print: code like `fn:(a,b)` is not CSS. */
  function warn(): void {
    for (const raw of candidates) {
      if (!raw.includes(":(") || warned.has(raw)) continue;
      warned.add(raw);
      for (const message of compiler.check(raw)) if (message.includes("did you mean")) console.error(`whirlwind  warning  ${message}`);
    }
  }

  async function write(): Promise<void> {
    const started = performance.now();
    let css = compiler.build(candidates);
    warn();
    if (options.minify) css = minify(css);
    if (outputPath) {
      await mkdir(dirname(outputPath), { recursive: true });
      await writeFile(outputPath, css);
      const ms = (performance.now() - started).toFixed(1);
      console.error(`whirlwind  ${(css.length / 1024).toFixed(1)} kB  ${ms} ms`);
    } else process.stdout.write(css);
  }

  /**
   * Reads everything again after a change. The system can report only one of
   * several files saved together, so the file it names is not enough. Nothing is
   * written when nothing changed, so writing the output cannot start a loop.
   */
  async function refresh(): Promise<void> {
    try {
      const nextSource = readInput();
      const nextSources = sourceFiles(cwd, nextSource, inputPath);
      sources = nextSources;
      if (options.watch) watchFolders();
      const next = scanSources().candidates;
      const edited = nextSource !== source;
      if (!edited && next.size === candidates.size && [...next].every((name) => candidates.has(name))) return;
      source = nextSource;
      candidates = next;
      // Keep the last good stylesheet until a mistake is fixed.
      if (edited) {
        broken = true;
        compiler = compile(source);
        broken = false;
        warnEmpty();
      }
      if (!broken) await write();
    } catch (error) {
      fail(error);
    }
  }

  await write();
  warnEmpty();
  if (outputPath) console.error(`whirlwind  scanned ${files.length} files, ${candidates.size} tokens`);
  if (!options.watch) return;

  console.error("whirlwind  watching for changes");
  watchFolders();
}
