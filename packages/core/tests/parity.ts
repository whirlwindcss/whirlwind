import { readFileSync } from "node:fs";
import { compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/index";
import { CLASSES } from "./classes";

/**
 * The parity scoreboard: every class in CLASSES is compiled by Tailwind and by
 * Whirlwind, and the generated rules are compared. Theme variables, @property
 * registrations and comments are left out; only the rules themselves count.
 */
const themeCss = readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8");
const input = `${themeCss}\n@tailwind utilities;`;

/** Keeps only utility rules: drops comments, :root, @property and @layer properties. */
export function rulesOnly(css: string): string {
  const out: string[] = [];
  let index = 0;
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  while (index < text.length) {
    const open = text.indexOf("{", index);
    const semi = text.indexOf(";", index);
    if (open === -1) break;
    if (semi !== -1 && semi < open) {
      index = semi + 1; // @layer properties;
      continue;
    }
    let depth = 0;
    let close = open;
    for (; close < text.length; close++) {
      if (text[close] === "{") depth++;
      else if (text[close] === "}" && --depth === 0) break;
    }
    const prelude = text.slice(index, open).trim();
    const block = text.slice(index, close + 1).trim();
    if (!/^(:root|@property|@layer properties|@keyframes)/.test(prelude)) out.push(block);
    index = close + 1;
  }
  return out
    .join("\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export type Result = { candidate: string; ok: boolean; tailwind: string; whirlwind: string };

export async function score(classes = CLASSES): Promise<Result[]> {
  const results: Result[] = [];
  for (const candidate of classes) {
    const tw = await tailwindCompile(input);
    const expected = rulesOnly(tw.build([candidate]));
    let actual = "";
    try {
      actual = rulesOnly(compile(input).build([candidate]));
    } catch (error) {
      actual = `ERROR ${(error as Error).message}`;
    }
    results.push({ candidate, ok: expected === actual, tailwind: expected, whirlwind: actual });
  }
  return results;
}

if (import.meta.main) {
  const filter = process.argv.slice(2);
  const results = await score(filter.length ? filter : CLASSES);
  const passed = results.filter((r) => r.ok).length;
  for (const r of results.filter((r) => !r.ok)) {
    console.log(`\n✗ ${r.candidate}\n--- tailwind\n${r.tailwind || "(nothing)"}\n--- whirlwind\n${r.whirlwind || "(nothing)"}`);
  }
  console.log(`\nParity: ${passed}/${results.length} (${((passed / results.length) * 100).toFixed(1)}%)`);
}
