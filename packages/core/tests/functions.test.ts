import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { compile as tailwind } from "tailwindcss";
import { compile } from "../src/compile";
import { inlineImports } from "../src/imports";

const THEME = readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8");
const flat = (css: string) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    // Which variables come along is another matter.
    .replace(/:root, :host \{[^}]*\}/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The same stylesheet and class through both engines. */
async function both(css: string, names: string[]): Promise<[ours: string, theirs: string]> {
  const input = `${THEME}\n${css}\n@tailwind utilities;`;
  return [flat(compile(input).build(names)), flat((await tailwind(input)).build(names))];
}

async function same(css: string, names: string[]) {
  for (const name of names) {
    const [ours, theirs] = await both(css, [name]);
    expect(`${name}: ${ours}`).toBe(`${name}: ${theirs}`);
  }
}

describe("functions in values, the same as Tailwind", () => {
  test("in class names", () =>
    same("", [
      "w-[--spacing(4)]",
      "w-[--spacing(1.5)]",
      "w-[--spacing(var(--n))]",
      "p-[calc(--spacing(4)+1px)]",
      "[--cell:--spacing(8)]",
      "bg-[--alpha(red/50%)]",
      "bg-[--alpha(var(--color-red-500)/50%)]",
      "bg-[--theme(--color-red-500)]",
      "bg-[--theme(--nope,blue)]",
      "bg-[--theme(--color-red-500_inline)]",
      "bg-[theme(--color-red-500)]",
      "bg-[theme(colors.red.500)]",
      "bg-[theme(colors.red.500/50%)]",
      "w-[theme(spacing.4)]",
      "w-[theme(spacing[2.5])]",
      "max-w-[theme(screens.md)]",
      "rounded-[theme(borderRadius.lg)]",
      "w-[theme(nope.x,3px)]",
      "min-[theme(--breakpoint-md)]:p-1",
    ]));
  test("a call that makes no sense makes no class", () =>
    same("", ["w-[theme(nope.x)]", "bg-[--theme(--nope)]", "w-[--spacing()]", "bg-[--alpha(red)]"]));
  test("in a stylesheet", async () => {
    for (const css of [
      ".a{width:--spacing(4);margin:calc(--spacing(2) * -1)}",
      ".a{color:theme(colors.red.500);b:theme('colors.red.500 / 20%');margin:-theme(spacing.4)}",
      ".a{b:theme(spacing.4);c:theme(--spacing);d:--theme(--color-red-500);content:'theme(x)'}",
      "@media (width >= theme(--breakpoint-md)){.a{color:red}}",
      "@media (width >= --theme(--breakpoint-md)){.a{color:red}}",
      "/* theme(nope) */ .a{color:--alpha(red / 25%)}",
    ]) {
      const strip = (text: string) => text.replace(/@supports[\s\S]*$/, "");
      const [ours, theirs] = (await both(css, [])).map((text) =>
        strip(text)
          .replace(/ ?([{};:]) ?/g, "$1")
          .replaceAll(";}", "}"),
      );
      expect(ours).toBe(theirs);
    }
  });
  test("mistakes in a stylesheet are errors", () => {
    expect(() => compile(`${THEME}.a{color:theme(colors.nope)}`)).toThrow("theme(colors.nope): no such theme value");
    expect(() => compile(`${THEME}.a{width:--spacing()}`)).toThrow("--spacing(): needs one number, like --spacing(4)");
    expect(() => compile(`${THEME}.a{color:--alpha(red)}`)).toThrow("--alpha(red): needs a color and an opacity, like --alpha(red / 50%)");
  });
  test("in a theme", () => {
    const css = compile('@import "@whirlwindcss/core"; @theme { --width-side: --spacing(64); }').build(["w-(--width-side)"]);
    expect(css).toContain("--width-side: calc(var(--spacing) * 64);");
  });
});

describe("@utility with a value, the same as Tailwind", () => {
  const cases: Array<[css: string, names: string[]]> = [
    [
      "@utility a-*{x:--value('inherit','auto');y:--value(--radius-*);z:--value([*])}",
      ["a-inherit", "a-xl", "a-[foo]", "a-zz", "a-(--x)", "a"],
    ],
    ["@utility o-*{opacity:calc(--value(integer) * 1%);opacity:--value([percentage])}", ["o-15", "o-[2%]", "o-1.5", "o-05"]],
    [
      "@utility c-*{color:--value(--color-*,[color]);color:color-mix(in oklab, --value(--color-*,[color]) calc(--modifier(integer) * 1%), transparent)}",
      ["c-red-500", "c-[red]/20", "c-red-500/[3%]", "c-red-500/zz", "hover:c-red-500!"],
    ],
    ["@utility f-*{font-size:--value(--text-*,[length]);line-height:--modifier([length],[*])}", ["f-lg", "f-lg/[3]", "f-[2px]", "f-lg/9"]],
    ["@utility lh-*{line-height:--value(--text-*--line-height)}", ["lh-lg", "lh-nope"]],
    ["@utility r-*{aspect-ratio:--value(ratio,[ratio]);n:--value(number);p:--value(percentage)}", ["r-3/4", "r-1.5", "r-1.3", "r-15%"]],
    ["@utility s-*{width:--spacing(--value(number));height:--value(integer);color:red}", ["s-4", "s-1.5"]],
    ["@utility st-*{color:red}", ["st-1", "st"]],
    ["@utility q-x-*{q:--value(integer)} @utility -q-x-*{q:calc(--value(integer) * -1)}", ["q-x-2", "-q-x-2"]],
    ["@utility only-*{q:--value(integer)}", ["-only-2", "only-3/4"]],
    ["@utility p-*{padding:--value([length])}", ["p-4", "p-[3px]", "p-[foo]"]],
    ["@utility d-*{a:--value(--default(4),integer);b:1}", ["d", "d-3"]],
    ["@utility e-*{a:--value(integer);--z:1;b:calc(1px + --value(integer))}", ["e-3"]],
    ["@utility g-*{&::before{a:--value(integer)}}", ["g-3", "g-x"]],
    ["@utility u-*{a:--value(integer) --value(integer);b:--modifier(integer)}", ["u-3", "u-3/4", "u-[length:3px]"]],
    ["@utility ty-*{a:--value([length])}", ["ty-[length:3px]", "ty-[color:red]", "ty-(length:--x)", "ty-(--x)"]],
    ["@utility no-*{a:--value([made-up],[line-width],[vector])}", ["no-[3px]", "no-[thin]", "no-[1_2_3]", "no-[red]"]],
    ["@utility sz-*{a:--value([absolute-size],[relative-size])}", ["sz-[x-large]", "sz-[larger]", "sz-[3px]"]],
  ];
  for (const [css, names] of cases) test(css.slice(9, css.indexOf("{")), () => same(css, names));

  test("works in @apply, and with @variant inside", () => {
    const css = compile(`${THEME}@utility o-*{opacity:calc(--value(integer) * 1%);@variant hover{color:red}} .x{@apply o-15}`).build([]);
    expect(flat(css)).toContain(".x{opacity: calc(15 * 1%); @media (hover: hover) { &:hover { color: red; } }}");
  });
  test("a name with odd characters is an error", () => {
    expect(() => compile("@utility Foo-*{a:--value(integer)}")).toThrow("@utility Foo-*");
  });
});

describe("CSS from packages", () => {
  const folders: string[] = [];
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  });
  function project(files: Record<string, string>) {
    const root = mkdtempSync(join(tmpdir(), "whirlwind-pkg-"));
    folders.push(root);
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), text);
    }
    return (css: string) => inlineImports(css, join(root, "src/app.css"));
  }
  const pkg = (body: object) => JSON.stringify(body);

  test("is found the way each package says", () => {
    const read = project({
      "node_modules/a/package.json": pkg({
        exports: { ".": { style: "./dist/a.css", default: "./dist/a.js" }, "./x.css": "./dist/x.css", "./t/*": "./dist/*.css" },
      }),
      "node_modules/a/dist/a.css": ".a{}",
      "node_modules/a/dist/x.css": ".x{}",
      "node_modules/a/dist/deep.css": ".deep{}",
      "node_modules/@s/b/package.json": pkg({ style: "b.css" }),
      "node_modules/@s/b/b.css": '@import "./c.css";',
      "node_modules/@s/b/c.css": ".c{background:url(./i.png)}",
      "node_modules/js/package.json": pkg({ main: "index.js" }),
      "node_modules/js/index.js": "",
    });
    expect(read('@import "a";')).toBe(".a{}");
    expect(read('@import "a/x.css" layer(base);')).toBe("@layer base {\n.x{}\n}");
    expect(read('@import "a/t/deep";')).toBe(".deep{}");
    expect(read('@import "@s/b";')).toBe(".c{background:url(../node_modules/@s/b/i.png)}");
  });
  test("is left alone when there is none, or it is ours", () => {
    const read = project({ "node_modules/js/package.json": pkg({ main: "index.js" }), "node_modules/bad/package.json": "{" });
    for (const css of [
      '@import "js";',
      '@import "nope";',
      '@import "bad";',
      '@import "@whirlwindcss/core";',
      '@import "https://a.com/x.css";',
      '@import "tailwindcss";',
    ])
      expect(read(css)).toBe(css);
  });
  test("a package cannot point outside itself", () => {
    const read = project({ "secret.css": ".no{}", "node_modules/e/package.json": pkg({ exports: "./../../secret.css" }) });
    expect(read('@import "e";')).toBe('@import "e";');
  });
});

describe("functions, the finer points", () => {
  test("a function in brackets decides what kind of class it is", () =>
    same("", [
      "text-[theme(colors.red.500)]",
      "text-[--theme(--color-red-500)]",
      "text-[--alpha(red/50%)]",
      "text-[--spacing(4)]",
      "stroke-[--alpha(red/50%)]",
      "decoration-[theme(colors.red.500)]",
      "w-[theme(spacing.0)]",
      "w-[theme(spacing.4)]",
      "[color:--theme(--color-red-500,blue)]",
    ]));
  test("a size from the theme is a size, where Tailwind writes a color", () => {
    expect(compile(`${THEME}\n@whirlwind utilities;`).build(["text-[theme(fontSize.lg)]"])).toContain("font-size: 1.125rem;");
  });
  test("an opacity can be a plain number", () =>
    same("", ["bg-[--alpha(red/.5)]", "bg-[theme(colors.red.500/0.5)]", "bg-[--alpha(red/1)]", "bg-[--alpha(red/100%)]"]));
  test("a theme value can use one that comes later, but not itself", () => {
    const build = (theme: string) => compile(`@theme { ${theme} } .a { width: theme(--color-b); }`).build([]);
    expect(build("--color-b: theme(--color-a); --color-a: --alpha(red / 50%);")).toContain(
      "width: color-mix(in oklab, red 50%, transparent)",
    );
    expect(() => build("--color-b: theme(--color-a); --color-a: theme(--color-b);")).toThrow("refers to itself");
  });
  test("a class that holds a call of its own does not hang the build", () => {
    const { build } = compile(`${THEME}\n@utility x-* { width: --value([*]); }\n@whirlwind utilities;`);
    expect(build(["x-[--value([*])]"])).toContain("width: --value([*])");
  });
});

test("the most exact pattern in a package's exports wins", () => {
  const root = mkdtempSync(join(tmpdir(), "whirlwind-exports-"));
  try {
    mkdirSync(join(root, "node_modules/p/deep"), { recursive: true });
    const exports = { "./*": "./*.css", "./themes/*": ["./deep/*.css"] };
    writeFileSync(join(root, "node_modules/p/package.json"), JSON.stringify({ exports }));
    writeFileSync(join(root, "node_modules/p/deep/dark.css"), ".dark{}");
    expect(inlineImports('@import "p/themes/dark";', join(root, "app.css"))).toBe(".dark{}");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
