import { readFileSync } from "node:fs";
import { compile } from "tailwindcss";

/** Tailwind's own output for a set of classes: the reference Whirlwind is scored against. */
const themeCss = readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8");
let compiler: Awaited<ReturnType<typeof compile>> | null = null;

export async function tailwind(classes: string[]): Promise<string> {
  compiler ??= await compile(`${themeCss}\n@tailwind utilities;`);
  return compiler.build(classes);
}

if (import.meta.main) {
  console.log(await tailwind(process.argv.slice(2)));
}
