import { readFileSync } from "node:fs";
import { join } from "node:path";

const FILE = join(import.meta.dir, "../../../packages/core/src/components.css");
const css = readFileSync(FILE, "utf8").replaceAll("\r\n", "\n");

/** The `@utility` blocks behind a component, its variations and animations included, exactly as the package ships them. */
export function componentSource(name: string): string {
  const blocks = [...css.matchAll(/^@utility ([\w-]+) \{\n[\s\S]*?^\}$/gm)]
    .filter(([, utility]) => utility === name || utility.startsWith(`${name}-`))
    .map(([block]) => block);
  if (blocks.length === 0) throw new Error(`No component called "${name}"`);
  const keyframes = [...css.matchAll(/^@theme \{\n {2}@keyframes ([\w-]+) \{\n[\s\S]*?^\}$/gm)]
    .filter(([, animation]) => blocks.some((block) => block.includes(animation)))
    .map(([block]) => block);
  return [...blocks, ...keyframes].join("\n\n");
}

/** Every component, without its variations. The guide shows the source of each. */
export function componentNames(): string[] {
  const guide = readFileSync(join(import.meta.dir, "../content/components.md"), "utf8");
  return [...guide.matchAll(/^\{\{source-([\w-]+)\}\}/gm)].map(([, name]) => name);
}
