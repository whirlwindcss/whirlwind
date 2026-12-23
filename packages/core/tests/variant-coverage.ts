import { readFileSync } from "node:fs";
import { __unstable__loadDesignSystem, compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/index";
import { rulesOnly } from "./parity";

/**
 * Every variant Tailwind's design system lists, with each of its suggested
 * values, applied to `flex` and compared across both engines. Compound
 * variants are also tried around `hover` and an arbitrary selector.
 *   bun tests/variant-coverage.ts
 */
const themeCss = readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8");
const input = `${themeCss}\n@tailwind utilities;`;
const ds = await __unstable__loadDesignSystem(`@import "tailwindcss";`, {
  base: import.meta.dir,
  loadStylesheet: async (id: string, base: string) => {
    const path = Bun.resolveSync(id === "tailwindcss" ? "tailwindcss/index.css" : id, base);
    return { path, base, content: readFileSync(path, "utf8") };
  },
} as never);

type VariantInfo = { name: string; values: string[]; isArbitrary: boolean; hasDash: boolean; selectors: unknown };
const names: string[] = [];
for (const v of ds.getVariants() as VariantInfo[]) {
  if (v.values.length === 0) names.push(v.name);
  for (const value of v.values) names.push(`${v.name}${v.hasDash ? "-" : ""}${value}`);
  if (["group", "peer", "not", "has", "in"].includes(v.name))
    names.push(`${v.name}-hover`, `${v.name}-[.x]`, `${v.name}-focus/name`.replace(/^(not|has|in)-focus\/name$/, "$1-focus"));
}
names.push(
  "[&.x]",
  "[.x_&]",
  "[@supports(display:grid)]",
  "data-[a=b]",
  "aria-[a=b]",
  "group-data-[a=b]",
  "peer-aria-busy",
  "has-[>img]",
  "not-[.x]",
  "nth-[2n+1]",
  "nth-3",
  "nth-last-3",
  "nth-last-[n+3]",
  "nth-of-type-2",
  "nth-of-type-[2n]",
  "nth-last-of-type-2",
  "nth-last-of-type-[2n+1]",
  "*:hover",
  "max-sm:md",
  "min-[calc(10rem-2px)]",
  "max-[calc(10rem-2px)]",
  "min-[clamp(1rem,2vw,3rem)]",
  "max-[min(40rem,50vw)]",
  "@sm:hover",
);

let same = 0;
const misses: string[] = [];
for (const name of names) {
  const candidate = `${name}:flex`;
  const expected = rulesOnly((await tailwindCompile(input)).build([candidate]));
  if (!expected) continue;
  const actual = rulesOnly(compile(input).build([candidate]));
  if (expected === actual) same++;
  else misses.push(candidate);
}
console.log(misses.join("\n"));
console.log(`\nVariants: ${same}/${same + misses.length}`);
if (misses.length > 0) process.exitCode = 1;
