import { readFileSync } from "node:fs";
import { join } from "node:path";

const FILE = join(import.meta.dir, "../../../packages/core/src/components.css");
const css = readFileSync(FILE, "utf8").replaceAll("\r\n", "\n");

/** The `@utility` blocks behind a component, its variations included, exactly as the package ships them. */
export function componentSource(name: string): string {
  const blocks = [...css.matchAll(/^@utility ([\w-]+) \{\n[\s\S]*?^\}$/gm)]
    .filter(([, utility]) => utility === name || utility.startsWith(`${name}-`))
    .map(([block]) => block);
  if (blocks.length === 0) throw new Error(`No component called "${name}"`);
  return blocks.join("\n\n");
}
