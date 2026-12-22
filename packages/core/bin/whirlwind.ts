#!/usr/bin/env bun
import { watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Compiler, compile } from "../src/compile";
import { inlineImports } from "../src/imports";
import { minify } from "../src/minify";
import { scan } from "../src/scan";

const HELP = `whirlwind: Tailwind-compatible CSS, built for Bun

Usage
  whirlwind -i app.css -o dist/app.css [--watch] [--minify]

Options
  -i, --input    Stylesheet to compile. Default: a file holding @import "@whirlwindcss/core";
  -o, --output   Where to write the CSS. Default: print to stdout
  -w, --watch    Rebuild when sources change
  -m, --minify   Minify the output
      --cwd      Folder to scan for class names. Default: current folder
  -h, --help     Show this help
`;

const { values } = parseArgs({
  options: {
    input: { type: "string", short: "i" },
    output: { type: "string", short: "o" },
    watch: { type: "boolean", short: "w" },
    minify: { type: "boolean", short: "m" },
    cwd: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(HELP);
  process.exit(0);
}

/** How long to wait after a save, so files saved together are read together. */
const SETTLE_MS = 30;

const cwd = resolve(values.cwd ?? process.cwd());
const inputPath = values.input ? resolve(values.input) : null;
const outputPath = values.output ? resolve(values.output) : null;

async function readInput(): Promise<string> {
  return inputPath ? inlineImports(await readFile(inputPath, "utf8"), inputPath) : '@import "@whirlwindcss/core";';
}

/** Compiles the stylesheet, or says what is wrong with it. */
function load(source: string): Compiler | null {
  try {
    return compile(source);
  } catch (error) {
    console.error(`whirlwind  error  ${error instanceof Error ? error.message : error}`);
    return null;
  }
}

const scanSources = () => scan(cwd, [outputPath ?? ""]);

let source: string;
try {
  source = await readInput();
} catch (error) {
  console.error(`whirlwind  error  ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
const first = load(source);
if (!first) process.exit(1);
let compiler: Compiler = first;
const { files, ...scanned } = scanSources();
let candidates = scanned.candidates;
/** True while the input has a mistake that `load` has already reported. */
let broken = false;

const warned = new Set<string>();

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
  if (values.minify) css = minify(css);
  if (outputPath) {
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, css);
    const ms = (performance.now() - started).toFixed(1);
    console.error(`whirlwind  ${(css.length / 1024).toFixed(1)} kB  ${ms} ms`);
  } else process.stdout.write(css);
}

await write();
if (outputPath) console.error(`whirlwind  scanned ${files.length} files, ${candidates.size} tokens`);

if (values.watch) {
  console.error("whirlwind  watching for changes");
  let timer: Timer | undefined;
  let running = Promise.resolve();
  watch(cwd, { recursive: true }, () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      running = running.then(refresh);
    }, SETTLE_MS);
  });
}

/**
 * Reads everything again after a change. The system can report only one of
 * several files saved together, so the file it names is not enough. Nothing is
 * written when nothing changed, so writing the output cannot start a loop.
 */
async function refresh(): Promise<void> {
  try {
    const nextSource = await readInput();
    const next = scanSources().candidates;
    const edited = nextSource !== source;
    if (!edited && next.size === candidates.size && [...next].every((name) => candidates.has(name))) return;
    source = nextSource;
    candidates = next;
    // Keep the last good stylesheet until a mistake is fixed.
    if (edited) {
      const loaded = load(source);
      broken = !loaded;
      if (loaded) compiler = loaded;
    }
    if (!broken) await write();
  } catch (error) {
    console.error(`whirlwind  error  ${error instanceof Error ? error.message : error}`);
  }
}
