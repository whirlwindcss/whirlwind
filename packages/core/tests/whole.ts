import { readFileSync } from "node:fs";
import { compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/index";
import { scan } from "../src/scan";
import { sourceFiles } from "../src/source-files";
import { rulesOnly } from "./parity";

/**
 * Whole-stylesheet parity: every class from a project compiled at once, so
 * ordering and merging are checked, not just each rule alone. Only classes
 * Whirlwind already matches one by one are included, so this isolates order.
 *   bun tests/whole.ts path/to/project
 */
const input = `${readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8")}\n@tailwind utilities;`;
const { candidates } = scan(sourceFiles(process.argv[2] ?? ".").list());
const matched: string[] = [];
for (const c of candidates) {
  const expected = rulesOnly((await tailwindCompile(input)).build([c]));
  if (expected && expected === rulesOnly(compile(input).build([c]))) matched.push(c);
}
const expected = rulesOnly((await tailwindCompile(input)).build(matched)).split("\n");
const actual = rulesOnly(compile(input).build(matched)).split("\n");
const at = expected.findIndex((line, i) => line !== actual[i]);
if (at === -1 && expected.length === actual.length)
  console.log(`Whole stylesheet identical: ${matched.length} classes, ${expected.length} lines`);
else {
  console.log(`First difference at line ${at} of ${expected.length} (${matched.length} classes)`);
  console.log(`--- tailwind\n${expected.slice(Math.max(0, at - 8), at + 12).join("\n")}`);
  console.log(`--- whirlwind\n${actual.slice(Math.max(0, at - 8), at + 12).join("\n")}`);
}
