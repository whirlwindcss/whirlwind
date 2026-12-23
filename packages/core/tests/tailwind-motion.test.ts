import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compile as tailwind } from "tailwindcss";
import { compile } from "../src/compile";
import type { Node } from "../src/css";
import { tailwindMotionCss } from "../src/motion/tailwind-css";
import { parseCss } from "../src/parse-css";
import { Theme } from "../src/theme";
import { createUtilities } from "../src/utilities/index";

const read = (path: string) => readFileSync(path, "utf8");
const motion = tailwindMotionCss(read(join(import.meta.dir, "../src/theme.css")));
const theme = read(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir));
/** One compiler per call, because Tailwind's remembers every class it was ever given. */
const inTailwind = async (classes: string[]) => (await tailwind(`${theme}\n${motion}\n@tailwind utilities;`)).build(classes);

/** Every declaration as "where { what", however the rules around it are nested. */
function flat(nodes: Node[], selector = "", around: string[] = []): string[] {
  return nodes.flatMap((node) => {
    if (node.kind === "decl") return [`${[...around].sort().join(" ")} ${selector} { ${node.property}: ${node.value}`];
    if (node.kind === "raw") return [];
    if (node.kind === "at") {
      if (/^(?:property|keyframes|theme)$/.test(node.name)) return [];
      return flat(node.nodes, selector, node.name === "layer" ? around : [...around, `@${node.name} ${node.params}`]);
    }
    return flat(
      node.nodes,
      node.selector.includes("&") ? node.selector.replaceAll("&", selector) : `${selector} ${node.selector}`.trim(),
      around,
    );
  });
}
const plain = (css: string) =>
  flat(parseCss(css.replace(/\/\*[\s\S]*?\*\//g, "")))
    .filter((line) => line.includes(" ."))
    .map((line) =>
      line
        .replace(/calc\((\d+) \* 1ms\)/g, "$1ms")
        .replace(/calc\(calc\(var\(--spacing\) \* (\d+)\) \* -1\)/g, "calc(var(--spacing) * -$1)")
        .replace(/\s+/g, " "),
    );

const additions = createUtilities(new Theme());
const FIXED = [...additions.additions].filter((name) => additions.hasStatic(name));
const WITH_VALUES = [
  ...["stagger-30", "stagger-[45ms]", "cycle", "cycle-2500", "cycle-[2s]"],
  ...["enter-distance-6", "enter-distance-1.5", "enter-distance-full", "enter-distance-[3rem]", "exit-distance-4", "exit-distance-full"],
  ...["scroll-drift-16", "-scroll-drift-10", "scroll-drift-[5rem]"],
  ...["spring", "spring-snappy", "spring-soft", "spring-bouncy"],
];

describe("motion classes inside Tailwind", () => {
  test("every class gives the CSS it gives in Whirlwind", async () => {
    const own = compile('@import "@whirlwindcss/core/theme.css";\n@whirlwind utilities;');
    for (const name of [...FIXED, ...WITH_VALUES]) {
      const expected = plain(own.build([name]));
      expect({ name, found: expected.length > 0 }).toEqual({ name, found: true });
      expect({ name, css: plain(await inTailwind([name])) }).toEqual({ name, css: expected });
    }
  });
  test("every new kind of class is covered here", () => {
    const covered = (root: string) =>
      [...FIXED, ...WITH_VALUES].some((name) => name === root || name.replace(/^-/, "").startsWith(`${root}-`));
    expect([...additions.additions].filter((name) => !covered(name))).toEqual([]);
  });
  test("variants, Tailwind's durations and the extra curves work with them", async () => {
    const css = await inTailwind(["md:enter-fade", "duration-500", "ease-out-quint", "hover:press"]);
    for (const piece of [".md\\:enter-fade", "--tw-duration: 500ms", "cubic-bezier(0.23, 1, 0.32, 1)", ".hover\\:press"])
      expect(css).toContain(piece);
  });
  test("a curve the project already has wins", async () => {
    const compiler = await tailwind(`${theme}\n@theme { --ease-drawer: linear; }\n${motion}\n@tailwind utilities;`);
    expect(compiler.build(["ease-drawer"])).toContain("--ease-drawer: linear;");
  });
  test("a class that makes no sense gives nothing", async () => {
    expect(plain(await inTailwind(["stagger-soon", "enter-distance-red", "cycle-1.5", "spring-wild"]))).toEqual([]);
  });
  test("someone who moves to Whirlwind later can leave the import where it is", () => {
    const before = '@import "@whirlwindcss/core";';
    expect(compile(`${before}\n@import "@whirlwindcss/core/motion.css";`).build(["enter-fade"])).toBe(
      compile(before).build(["enter-fade"]),
    );
  });
  test("every animation it names is in the file, and Tailwind's own curves are left alone", () => {
    const made = new Set([...motion.matchAll(/@keyframes ([\w-]+)/g)].map((match) => match[1]));
    for (const [, name] of motion.matchAll(/animation(?:-name)?: (ww-[\w-]+)/g)) expect(made).toContain(name);
    expect(motion).not.toMatch(/--ease-(?:in|out|in-out):/);
  });
});
