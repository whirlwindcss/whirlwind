import { describe, expect, test } from "bun:test";
import { contrast, parseColor } from "../src/color";
import { compile } from "../src/compile";
import { BUILT_IN } from "../src/themes/built-in";
import { TOKENS } from "../src/themes/derive";

const build = (css: string, classes: string[]) => compile(`@import "@whirlwindcss/core";\n${css}`).build(classes);
/** The declarations of the first rule with exactly this selector. */
const block = (css: string, selector: string) => css.split(`${selector} {`)[1]?.split("}")[0] ?? "";

describe("color", () => {
  test("reads the formats people write", () => {
    const red = parseColor("#ff0000")!;
    for (const same of ["#f00", "rgb(255 0 0)", "rgb(255, 0, 0)", "hsl(0 100% 50%)", "oklch(62.8% 0.2577 29.23)"]) {
      const color = parseColor(same)!;
      expect(color.l).toBeCloseTo(red.l, 2);
      expect(color.c).toBeCloseTo(red.c, 2);
    }
    for (const bad of ["red-ish", "var(--x)", "#12", "oklch(1)"]) expect(parseColor(bad)).toBeNull();
    // Each of these is refused by browsers, so accepting one would leave the page without that color.
    const invalid = [
      "oklch(0.5, 0.2, 30)",
      "rgb(1, 2 3)",
      "rgb(0/0/0)",
      "rgb(10%, 2, 3)",
      "hsl(0, 50, 50)",
      "hsl(0,50',50)",
      "hsl(0,1{}x{},1)",
      "rgb(1.2.3 0 0)",
    ];
    for (const bad of invalid) expect([bad, parseColor(bad)]).toEqual([bad, null]);
    for (const good of ["rgb(1, 2, 3, 0.5)", "rgb(1 2 3 / 50%)", "hsl(120deg 80% 40%)", "hsl(120, 80%, 40%)", "oklch(50% 0.1 30deg)"])
      expect([good, parseColor(good) !== null]).toEqual([good, true]);
    expect(parseColor("hsl(0 300% 25%)")).toEqual(parseColor("hsl(0 100% 25%)"));
    expect(parseColor("rgb(300 -5 0)")).toEqual(parseColor("rgb(255 0 0)"));
  });
  test("contrast is the WCAG ratio", () => {
    expect(contrast(parseColor("#fff")!, parseColor("#000")!)).toBeCloseTo(21, 1);
  });
});

const contrastOf = (css: string, front: string, back: string) => {
  const color = (token: string) => parseColor(new RegExp(`--color-${token}: ([^;]+)`).exec(css)![1])!;
  return contrast(color(front), color(back));
};

/** How well text on the primary color reads. */
function onPrimary(primary: string): number {
  const css = block(build(`@theme "x" { --color-primary: ${primary}; }`, ["bg-primary", "text-on-primary"]), '[data-theme="x"]');
  return contrastOf(css, "on-primary", "primary");
}

describe("@themes", () => {
  test("the first is the default, and the other scheme follows the system", () => {
    const out = build("@themes light, dark;", ["bg-page"]);
    expect(block(out, ":root, :host")).toContain("color-scheme: light;");
    expect(out).toContain('[data-theme="light"]');
    expect(out).toContain('[data-theme="dark"]');
    expect(out).toMatch(/@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme\]\) \{\s*color-scheme: dark;/);
  });
  test("works the other way round, and with one theme there is nothing to follow", () => {
    expect(build("@themes dark, light;", ["bg-page"])).toContain("@media (prefers-color-scheme: light)");
    expect(build("@themes sirocco;", ["bg-page"])).not.toContain("prefers-color-scheme");
  });
  test("only the tokens in use are written", () => {
    const out = build("@themes light, dark;", ["bg-page"]);
    expect(block(out, '[data-theme="dark"]')).toContain("--color-page:");
    expect(out).not.toContain("--color-danger:");
  });
  test("all turns every built-in theme on", () => {
    const out = build("@themes all;", ["bg-primary"]);
    for (const name of Object.keys(BUILT_IN)) expect(out).toContain(`[data-theme="${name}"]`);
  });
  test("a misspelt name says so", () => {
    expect(() => build("@themes light, sirroco;", [])).toThrow('unknown theme "sirroco", did you mean "sirocco"?');
  });
  test("nothing changes without it", () => {
    const out = build("", ["dark:flex", "bg-page"]);
    expect(out).not.toContain("data-theme");
    expect(out).not.toContain(".bg-page");
    expect(out).toContain("@media (prefers-color-scheme: dark)");
  });
});

describe('@theme "name"', () => {
  test("one color is enough for a whole theme", () => {
    const out = build(
      '@theme "brand" { --color-primary: #ff5500; }',
      TOKENS.map((token) => `bg-${token}`),
    );
    const brand = block(out, '[data-theme="brand"]');
    for (const token of TOKENS) expect(brand).toContain(`--color-${token}: `);
    expect(brand).toContain("--color-primary: #ff5500;");
  });
  test("a dark page makes a dark theme", () => {
    expect(block(build('@theme "night" { --color-page: #101010; }', ["bg-page"]), '[data-theme="night"]')).toContain("color-scheme: dark;");
  });
  test("extends a built-in theme, and derived colors follow the change", () => {
    const own = build('@themes light, dark;\n@theme "dark" { --color-primary: #ffff00; }', ["bg-page", "bg-primary", "text-on-primary"]);
    const dark = block(own, '[data-theme="dark"]');
    expect(dark).toContain("--color-primary: #ffff00;");
    expect(dark).toContain(`--color-page: ${BUILT_IN.dark["--color-page"]};`);
    expect(contrast(parseColor("#ffff00")!, parseColor(/--color-on-primary: ([^;]+)/.exec(dark)![1])!)).toBeGreaterThan(4.5);
  });
  test("can change any other token, and use palette colors", () => {
    const out = build('@themes light;\n@theme "soft" { --color-primary: var(--color-sky-600); --radius-lg: 2rem; }', [
      "rounded-lg",
      "text-on-primary",
    ]);
    expect(block(out, '[data-theme="soft"]')).toContain("--radius-lg: 2rem;");
    expect(block(out, ":root, :host")).toContain("--radius-lg: 0.5rem;");
  });
  test("a color it cannot read is an error that says what to do", () => {
    expect(() => build('@theme "x" { --color-primary: fancy(1); }', [])).toThrow('@theme "x": cannot read --color-primary: fancy(1)');
  });
  test("comments and strings that mention themes are left alone", () => {
    expect(build("/* @themes nope; */\n.a::before { content: '@themes nope;'; }", [])).toContain("content: '@themes nope;'");
  });
});

describe("sections with a theme of their own", () => {
  test("get tokens that are built from theme colors, and defaults the outer theme changed", () => {
    const css =
      '@themes light, dark;\n@theme { --shadow-edge: 0 0 0 1px var(--color-line); }\n@theme "soft" { --radius-lg: 2rem; }\n.card { box-shadow: var(--shadow-edge); }';
    const light = block(build(css, ["rounded-lg"]), '[data-theme="light"]');
    expect(light).toContain("--shadow-edge: 0 0 0 1px var(--color-line);");
    expect(light).toContain("--color-line:");
    expect(light).toContain("--radius-lg: 0.5rem;");
  });
  test("palette colors a theme points at are written too", () => {
    const out = build('@themes light;\n@theme "sea" { --color-primary: var(--color-sky-600); }', ["bg-primary"]);
    expect(out).toContain("--color-sky-600: oklch(");
  });
});

describe("dark: follows the themes", () => {
  test("matches dark themes, and the system only until a theme is chosen", () => {
    const out = build("@themes light, dark, sirocco;", ["dark:flex"]);
    expect(out).toContain('[data-theme="dark"]');
    expect(out).toContain('[data-theme="sirocco"]');
    expect(out).toMatch(/@media \(prefers-color-scheme: dark\) \{[^@]*:root:not\(\[data-theme\]\)/);
  });
  test("not-dark is its exact opposite", () => {
    const out = build("@themes light, dark;", ["not-dark:flex"]);
    expect(out).toContain('.not-dark\\:flex:where([data-theme="light"], [data-theme="light"] *)');
    expect(out).toContain("@media not (prefers-color-scheme: dark)");
  });
  test("a page of only dark themes is always dark, one of only light themes never", () => {
    expect(build("@themes sirocco;", ["dark:flex"])).not.toContain("prefers-color-scheme");
    expect(build("@themes light;", ["dark:flex"])).toContain(".dark\\:flex:not(*)");
  });
});

describe("mistakes and edge cases", () => {
  test("a list at the end of the file needs no semicolon, and one before a rule says it does", () => {
    expect(build("@themes light, dark", ["bg-page"])).toContain('[data-theme="dark"]');
    expect(() => build("@themes light, dark\n.keep { color: red; }", [])).toThrow("@themes needs a list");
    expect(() => build("@theme", [])).toThrow("@theme needs a { } block");
  });
  test("a name without quotes, or with spaces in them, is refused", () => {
    for (const name of ["brand", '"my brand"']) expect(() => build(`@theme ${name} { --color-primary: red; }`, [])).toThrow("in quotes");
    expect(build("@theme inline static { --color-x: red; }", ["bg-x"])).toContain("background-color: red;");
  });
  test("a plain @theme block changes every theme, and a named one has the last word", () => {
    const out = build('@themes light, dark;\n@theme { --color-primary: #ff0000; }\n@theme "dark" { --color-primary: #00ff00; }', [
      "bg-primary",
    ]);
    expect(block(out, '[data-theme="light"]')).toContain("--color-primary: #ff0000;");
    expect(block(out, '[data-theme="dark"]')).toContain("--color-primary: #00ff00;");
  });
  test("changing a built-in theme that is not turned on says how to turn it on", () => {
    expect(() => build('@theme "dark" { --color-primary: #0f0; }', [])).toThrow("@themes light, dark;");
  });
  test("text is readable on any page color, whatever color-scheme says", () => {
    const tokens = TOKENS.map((token) => `bg-${token}`);
    const pages = [
      "#289928",
      "#ff0000",
      "#808080",
      "#777777",
      "#0000ff",
      ...Array.from({ length: 21 }, (_, i) => `oklch(${i * 5}% 0.05 200)`),
    ];
    for (const page of pages) {
      for (const scheme of ["", "color-scheme: dark;", "color-scheme: light;"]) {
        const css = block(build(`@theme "x" { ${scheme} --color-page: ${page}; }`, tokens), '[data-theme="x"]');
        for (const front of ["ink", "muted", "link"]) {
          for (const back of ["page", "surface", "raised"]) {
            expect([page, front, back, contrastOf(css, front, back) >= 4.5]).toEqual([page, front, back, true]);
          }
        }
      }
    }
  });
  test("text on a mid-tone falls back to black or white, whichever reads better", () => {
    expect(onPrimary("#188a41")).toBeGreaterThanOrEqual(4.5);
    for (let r = 0; r < 256; r += 51)
      for (let g = 0; g < 256; g += 51)
        for (let b = 0; b < 256; b += 51) expect(onPrimary(`rgb(${r} ${g} ${b})`)).toBeGreaterThanOrEqual(4.5);
  });
  test("a color can point at one that is worked out, but not at itself", () => {
    const css = '@theme "x" { --color-page: #000; --color-accent: var(--color-primary); }';
    expect(block(build(css, ["bg-accent"]), '[data-theme="x"]')).toContain("--color-accent: var(--color-primary);");
    expect(() => build('@theme "x" { --color-accent: var(--color-accent); }', [])).toThrow("points back at itself");
  });
  test("dark: comes before a pseudo-element, where a selector allows it", () => {
    for (const name of ["before:dark:flex", "dark:before:flex", "file:dark:flex", "before:hover:dark:flex"]) {
      const out = build("@themes light, dark;", [name]);
      expect(out).toContain(":where([data-theme");
      expect(out).not.toMatch(/::[\w-]+(:hover)?:(where|not)\(/);
    }
  });
  test("keyframes in a named block are kept, and its extra tokens stay in that theme", () => {
    const out = build(
      '@themes light;\n@theme "soft" { --color-glow: #fea; --animate-glow: glow 1s; @keyframes glow { to { opacity: 0; } } }',
      ["bg-glow", "animate-glow"],
    );
    expect(out).toContain("@keyframes glow");
    expect(block(out, ":root, :host")).not.toContain("--color-glow");
    expect(block(out, '[data-theme="soft"]')).toContain("--color-glow: #fea;");
  });
});

describe("the pace of a theme", () => {
  test("is written for the motion classes in use, and only those", () => {
    const out = build("@themes light, bora;", ["enter-fade"]);
    expect(block(out, '[data-theme="bora"]')).toContain("--ww-enter-duration: 140ms;");
    expect(out).not.toContain("--ww-press-scale:");
  });
  test("gives way to one set for every theme", () => {
    const out = build("@themes light, bora;\n@theme { --ww-press-scale: 0.9; }", ["press"]);
    expect(block(out, '[data-theme="bora"]')).toContain("--ww-press-scale: 0.9;");
  });
  test("stays quick everywhere, and leaves faster than it arrives", () => {
    for (const values of Object.values(BUILT_IN)) {
      const [enter, exit] = ["enter", "exit"].map((name) => Number.parseInt(values[`--ww-${name}-duration`], 10));
      expect(enter).toBeLessThan(300);
      expect(exit).toBeLessThan(enter);
    }
  });
});

describe("built-in themes", () => {
  const text: Array<[string, string]> = [
    ["ink", "page"],
    ["ink", "surface"],
    ["ink", "raised"],
    ["muted", "page"],
    ["muted", "surface"],
    ["muted", "raised"],
    ["link", "page"],
    ["link", "surface"],
    ...["primary", "accent", "success", "warning", "danger"].map((name): [string, string] => [`on-${name}`, name]),
  ];
  for (const name of Object.keys(BUILT_IN)) {
    test(`${name} is readable everywhere`, () => {
      const css = block(
        build(
          `@themes ${name};`,
          TOKENS.map((token) => `bg-${token}`),
        ),
        `[data-theme="${name}"]`,
      );
      const color = (token: string) => parseColor(new RegExp(`--color-${token}: ([^;]+)`).exec(css)![1])!;
      for (const [front, back] of text) expect([front, back, contrast(color(front), color(back)) >= 4.5]).toEqual([front, back, true]);
    });
  }
});
