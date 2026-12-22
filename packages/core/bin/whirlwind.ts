#!/usr/bin/env bun
import { watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Compiler, compile } from "../src/compile";
import { minify } from "../src/minify";
import { extractCandidates, isScannable, scan } from "../src/scan";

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

const cwd = resolve(values.cwd ?? process.cwd());
const inputPath = values.input ? resolve(values.input) : null;
const outputPath = values.output ? resolve(values.output) : null;

async function readInput(): Promise<string> {
  return inputPath ? readFile(inputPath, "utf8") : '@import "@whirlwindcss/core";';
}

/** Compiles the stylesheet, or says what is wrong with it. */
async function load(): Promise<Compiler | null> {
  try {
    return compile(await readInput());
  } catch (error) {
    console.error(`whirlwind  error  ${error instanceof Error ? error.message : error}`);
    return null;
  }
}

const first = await load();
if (!first) process.exit(1);
let compiler: Compiler = first;
const { candidates, files } = scan(cwd, undefined, [outputPath ?? ""]);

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
  let pending = false;
  const queue = new Set<string>();
  watch(cwd, { recursive: true }, (_event, name) => {
    if (!name) return;
    const path = join(cwd, name);
    if (path === outputPath) return;
    if (path !== inputPath && !isScannable(name)) return;
    queue.add(path);
    if (!pending) {
      pending = true;
      setTimeout(flush, 15);
    }
  });

  async function flush(): Promise<void> {
    pending = false;
    const changed = [...queue];
    queue.clear();
    let dirty = false;
    for (const path of changed) {
      if (path === inputPath) {
        const next = await load();
        if (!next) continue; // Keep the last good stylesheet until this one is fixed.
        compiler = next;
        dirty = true;
        continue;
      }
      const before = candidates.size;
      try {
        extractCandidates(await readFile(path, "utf8"), candidates);
      } catch {
        continue; // deleted or unreadable mid-save
      }
      if (candidates.size !== before) dirty = true;
    }
    if (dirty) await write();
  }
}
