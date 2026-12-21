import { readFileSync, writeFileSync } from "node:fs";
import { __unstable__loadDesignSystem, compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/index";
import { rulesOnly } from "./parity";

/**
 * Full coverage: every class Tailwind's own class list knows about (the
 * IntelliSense list), compiled by both engines. Writes a report of misses
 * grouped by utility root to .coverage-<filter>.txt.
 *   bun tests/coverage.ts [prefix ...]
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
// Prefixes to check, matched with or without a leading `-`: `bun tests/coverage.ts mask scroll-`
const prefixes = process.argv.slice(2);
const filter = prefixes.length ? prefixes.join("+").replace(/[^\w+-]/g, "") : null;
const classes = (ds.getClassList() as Array<[string, unknown]>)
  .map(([name]) => name)
  .filter((name) => !prefixes.length || prefixes.some((p) => name.replace(/^-/, "").startsWith(p)));

const tw = await tailwindCompile(input);
let same = 0;
const misses = new Map<string, string[]>();
const started = performance.now();
for (const name of classes) {
  // One compiler per engine is fine here: rulesOnly over a single class.
  const expected = rulesOnly((await tailwindCompile(input)).build([name]));
  const actual = rulesOnly(compile(input).build([name]));
  if (expected === actual) same++;
  else {
    const root = name.replace(/^-/, "").split("-")[0];
    misses.set(root, [...(misses.get(root) ?? []), name]);
  }
}
void tw;
const total = classes.length;
const lines = [...misses]
  .sort((a, b) => b[1].length - a[1].length)
  .map(([root, list]) => `${root} (${list.length}): ${list.slice(0, 12).join(" ")}${list.length > 12 ? " …" : ""}`);
writeFileSync(new URL(`../.coverage-${filter ?? "all"}.txt`, import.meta.url), lines.join("\n"));
console.log(lines.slice(0, 80).join("\n"));
console.log(
  `\nCoverage: ${same}/${total} (${((same / total) * 100).toFixed(1)}%) in ${((performance.now() - started) / 1000).toFixed(0)} s`,
);
if (same !== total) process.exitCode = 1;
