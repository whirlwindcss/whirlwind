import { readFileSync } from "node:fs";
import { compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/index";
import { scan } from "../src/scan";
import { sourceFiles } from "../src/source-files";
import { rulesOnly } from "./parity";

/**
 * Real-world parity and speed: scan a project, compile every candidate with
 * both engines, then compare class by class.
 *   bun tests/realworld.ts path/to/project
 */
const dir = process.argv[2];
if (!dir) throw new Error("Pass a project folder");
const input = `${readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8")}\n@tailwind utilities;`;

const t0 = performance.now();
const { candidates, files } = scan(sourceFiles(dir).list());
const t1 = performance.now();
const tw = await tailwindCompile(input);
const twCss = tw.build([...candidates]);
const t2 = performance.now();
const cwCss = compile(input).build(candidates);
const t3 = performance.now();

// Which candidates does each engine accept?
const accepted = (css: string) => new Set([...css.matchAll(/^\s*(?:[:.\w(@-]|\\)[^{]*\{/gm)].map((m) => m[0]));
console.log(`files ${files.length}, tokens ${candidates.size}, scan ${(t1 - t0).toFixed(0)} ms`);
console.log(`tailwind  ${(t2 - t1).toFixed(0)} ms  ${twCss.length} bytes`);
console.log(`whirlwind ${(t3 - t2).toFixed(0)} ms  ${cwCss.length} bytes`);

// Per class comparison over everything Tailwind generated.
const twCompiler = async (c: string) => rulesOnly((await tailwindCompile(input)).build([c]));
let same = 0;
const misses: string[] = [];
for (const candidate of candidates) {
  const expected = await twCompiler(candidate);
  if (!expected) continue;
  const actual = rulesOnly(compile(input).build([candidate]));
  if (expected === actual) same++;
  else misses.push(candidate);
}
const total = same + misses.length;
console.log(`\nclasses Tailwind generates: ${total}\nmatching exactly: ${same} (${((same / total) * 100).toFixed(1)}%)`);
console.log(`\nmisses:\n${misses.join("\n")}`);
void accepted;
