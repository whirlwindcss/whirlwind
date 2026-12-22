import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/compile";

const themeCss = readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8");

/** The stylesheet compiled by both engines, without the theme and the whitespace. */
async function both(css: string, classes: string[] = []): Promise<[string, string]> {
  const theirs = (await tailwindCompile(`${themeCss}\n@tailwind utilities;\n${css}`)).build(classes);
  const ours = compile(`${themeCss}\n@tailwind utilities;\n${css}`).build(classes);
  return [squash(ours), squash(theirs)];
}
const squash = (css: string) =>
  css
    .replace(/@layer properties;/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(?:@layer properties|@property)[^{]*\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/g, "")
    .replace(/:root, :host \{[^}]*\}/, "")
    .replace(/@keyframes[\s\S]*$/, "")
    .replace(/\s+/g, "");
const build = (css: string, classes: string[] = []) => compile(`@import "@whirlwindcss/core";\n${css}`).build(classes);

describe("@apply", () => {
  test("writes the same declarations as Tailwind, in the same order", async () => {
    for (const css of [
      ".b { color: red; @apply px-4 py-2 rounded-lg font-bold; margin: 0; }",
      ".b { @apply bg-sky-500/50; }",
      ".b { @apply p-2 md:p-4 dark:flex; }",
      ".b { @apply flex before:block; }",
      ".b { @apply flex! }",
      "@media print { .b { color: red; .c { @apply hidden; } } }",
      ".b { @apply content-['a;}b'] w-[calc(100%-1rem)]; }",
    ]) {
      const [ours, theirs] = await both(css);
      expect(ours).toBe(theirs);
    }
  });
  test("takes states, groups and Whirlwind's own classes", () => {
    const out = build(".b { @apply hover:(underline,text-white) enter-fade press; }");
    expect(out).toContain("&:hover {");
    expect(out).toContain("@starting-style {");
    expect(out).toContain("&:active {");
    expect(out).not.toContain("@apply");
  });
  test("brings the variables, registered properties and keyframes it needs", () => {
    const out = build(".b { @apply bg-rose-500 shadow-lg animate-spin exit-fade; }");
    expect(out).toContain("--color-rose-500:");
    expect(out).toContain("@property --tw-shadow");
    expect(out).toContain("@keyframes spin");
    expect(out).toContain("@keyframes ww-exit");
  });
  test("says which class is unknown and what was probably meant", () => {
    expect(() => build(".b { @apply flxe; }")).toThrow('@apply: unknown class "flxe", did you mean "flex"?');
    expect(() => build(".x { color: red } .b { @apply x; }")).toThrow('@apply: unknown class "x"');
  });
  test("must be inside a rule", () => {
    expect(() => build("@apply flex;")).toThrow("@apply: put it inside a rule");
    expect(() => build("@layer components { @apply flex; }")).toThrow("@apply: put it inside a rule");
  });
  test("is left alone in comments and strings", () => {
    const css = '/* @apply nope; */\n.b { content: "@apply nope;"; }';
    expect(build(css)).toContain(css);
  });
});

describe("@utility", () => {
  test("makes a class that takes variants, as in Tailwind", async () => {
    const css = "@utility card { @apply px-4; color: red; &:hover { color: blue; } .icon { width: 1px; } @media print { display: none; } }";
    for (const classes of [["md:card"], ["md:card", "px-2"], ["md:card!"]]) {
      const [ours, theirs] = await both(css, classes);
      expect(ours).toBe(theirs);
    }
  });
  test("keeps its nested rules in the order they were written, since that decides which wins", () => {
    const out = build("@utility a { &:where(.x) { color: red; } @media print { color: blue; } }", ["a"]);
    expect(out.indexOf("color: red")).toBeLessThan(out.indexOf("color: blue"));
  });
  test("adds to a built-in class of the same name", () => {
    const out = build("@utility container { margin-inline: auto; }", ["container"]);
    expect(out).toContain("max-width: 48rem;");
    expect(out).toContain("margin-inline: auto;");
  });
  test("adds to a built-in class with a value too", async () => {
    for (const [css, classes] of [
      ["@utility p-4 { margin: 0; }", ["md:p-4"]],
      ["@utility bg-red-500 { margin: 0; }", ["md:bg-red-500"]],
    ] as Array<[string, string[]]>) {
      const [ours, theirs] = await both(css, classes);
      for (const declaration of theirs.match(/[\w-]+:[^;{}]+;/g) ?? []) expect(ours).toContain(declaration);
    }
  });
  test("can use other utilities, written in any order, but not itself", () => {
    expect(build("@utility a { @apply b; } @utility b { color: red; }", ["a"])).toMatch(/\.a \{\s*color: red;/);
    expect(() => build("@utility a { @apply b; } @utility b { @apply a; }")).toThrow("@apply: a uses itself, through a, b, a");
  });
  test("is only written when used", () => {
    expect(build("@utility card { color: red; }")).not.toContain("color: red");
  });
  test("explains what it cannot do", () => {
    expect(() => build("@utility tab-* { tab-size: 4; }")).toThrow("@utility tab-*: names ending in -* are not supported yet");
    expect(() => build(".b { @utility c { color: red; } }")).toThrow("@utility: cannot go inside another rule");
  });
});

describe("@custom-variant", () => {
  test("matches Tailwind, in both forms", async () => {
    for (const [css, classes] of [
      ["@custom-variant dark (&:where(.dark, .dark *));", ["dark:flex", "dark:hover:flex", "not-dark:flex", "group-dark:flex"]],
      ["@custom-variant q (@media print);", ["q:flex", "not-q:flex"]],
      ["@custom-variant m { @media print { &:hover { @slot; } } }", ["m:flex"]],
      ["@custom-variant j (:hover);", ["j:flex"]],
      ["@custom-variant hd { @variant dark { @variant hover { @slot; } } }", ["hd:flex"]],
      ["@custom-variant m { &:hover { @slot; } &:focus { @slot; } }", ["group-m:flex"]],
      ["@custom-variant theme { &:where(.x *) { @slot; } }", ["theme:flex"]],
    ] as Array<[string, string[]]>) {
      const [ours, theirs] = await both(css, classes);
      expect(ours).toBe(theirs);
    }
  });
  test("a list of selectors gives each its own rule", () => {
    const out = build("@custom-variant two (&:hover, &:focus);", ["two:active:flex"]);
    expect(out).toContain(".two\\:active\\:flex:hover:active {");
    expect(out).toContain(".two\\:active\\:flex:focus:active {");
  });
  test("keeps the place of a variant it replaces, so order does not change", async () => {
    const [ours, theirs] = await both("@custom-variant dark (&:where(.dark, .dark *));", ["dark:p-1", "print:p-1", "md:p-1", "p-1"]);
    expect(ours).toBe(theirs);
  });
  test("works in groups and with themes on", () => {
    const out = build("@themes light, dark;\n@custom-variant dark (&:where(.dark, .dark *));", ["dark:(flex,p-4)"]);
    expect(out).toContain(":where(.dark, .dark *)");
  });
  test("may use another, written before or after", () => {
    const css = "@custom-variant a { @variant b { @slot; } } @custom-variant b (&.b);";
    expect(build(css, ["a:flex"])).toContain(".a\\:flex.b {");
    const loop = "@custom-variant a { @variant b { @slot; } } @custom-variant b { @variant a { @slot; } }";
    expect(() => build(loop)).toThrow("@custom-variant a: uses itself, through a, b, a");
  });
  test("says what is wrong", () => {
    expect(() => build("@custom-variant x ();")).toThrow("@custom-variant x: has an empty selector");
    expect(() => build("@custom-variant x;")).toThrow("@custom-variant x: needs a selector");
    expect(() => build("@custom-variant x { &:hover { color: red; } }")).toThrow("@custom-variant x: needs an @slot");
  });
});

describe("@variant", () => {
  test("wraps its rules in the variant", () => {
    const out = build(".b { @variant hover { color: red; } @variant dark { @apply flex; } }");
    expect(out).toMatch(/@media \(hover: hover\) \{\s*&:hover \{\s*color: red;/);
    expect(out).toMatch(/@media \(prefers-color-scheme: dark\) \{\s*display: flex;/);
  });
  test("can be nested, stacked and custom", () => {
    const out = build("@custom-variant x (&.x); .b { @variant x:focus { @variant md { color: red; } } }");
    expect(out).toContain("&.x:focus {");
    expect(out).toContain("@media (width >= 48rem) {");
    expect(out).not.toContain("@variant");
  });
  test("names an unknown one", () => {
    expect(() => build(".b { @variant nope { color: red; } }")).toThrow('@variant: unknown variant "nope"');
  });
});

test("large stylesheets stay quick", () => {
  const css = Array.from({ length: 2000 }, (_, i) => `.a${i} { @variant dark { color: red; } @apply flex; }`).join("\n");
  const started = performance.now();
  build(css);
  expect(performance.now() - started).toBeLessThan(3000);
});

describe("@theme inline", () => {
  const shadcn = `:root { --background: white; --radius: 1rem; } .dark { --background: black; }
@custom-variant dark (&:is(.dark *));
@theme inline { --color-background: var(--background); --radius-lg: var(--radius); --font-sans: var(--font-sans); --text-huge: 9rem; --text-huge--line-height: 1; }
@layer base { body { @apply bg-background font-sans; } }`;
  test("classes use the value itself, so .dark works on any element", async () => {
    for (const classes of [
      ["md:bg-background"],
      ["md:bg-background/50"],
      ["md:rounded-lg"],
      ["md:font-sans"],
      ["md:text-huge"],
      ["dark:bg-background"],
    ]) {
      const [ours, theirs] = await both(shadcn, classes);
      expect(ours).toBe(theirs);
    }
  });
  test("a plain @theme still goes through the variable", () => {
    expect(build("@theme { --color-brand: red; }", ["bg-brand"])).toContain("background-color: var(--color-brand);");
  });
  test("a token that names itself does not land on :root, where it would cancel itself", () => {
    expect(build(shadcn, ["font-sans"])).not.toContain("--font-sans: var(--font-sans);");
  });
});
