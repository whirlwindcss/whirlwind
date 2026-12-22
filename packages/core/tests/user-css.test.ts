import { describe, expect, test } from "bun:test";
import { compile } from "../src/compile";

const build = (after: string, classes: string[] = [], before = "") =>
  compile(`${before}@import "@whirlwindcss/core";\n${after}`).build(classes);

describe("CSS written next to the framework import", () => {
  test("is kept, after the utilities", () => {
    const out = build(".mine { color: red; }", ["p-4"]);
    expect(out).toContain(".mine { color: red; }");
    expect(out.indexOf(".mine")).toBeGreaterThan(out.indexOf(".p-4"));
    expect(out).not.toContain("@whirlwind utilities");
  });

  test("keeps the theme variables it uses", () => {
    const out = build("@theme { --color-brand: red; }\n.mine { color: var(--color-brand); background: var(--color-sky-500); }");
    expect(out).toContain("--color-brand: red;");
    expect(out).toContain("--color-sky-500:");
    expect(out).not.toContain("--color-rose-500:");
  });

  test("keeps the keyframes it uses", () => {
    expect(build(".mine { animation: var(--animate-spin); }")).toContain("@keyframes spin");
    expect(build(".mine { color: red; }")).not.toContain("@keyframes");
  });

  test("moves @import to the top, where browsers accept it", () => {
    const url = '@import url("https://example.com/css?family=A:wght@400;700");';
    const out = build(`/* @import "not-me.css"; */\n${url}\n.mine { color: red; }`);
    expect(out.indexOf(url)).toBeGreaterThan(-1);
    expect(out.indexOf(url)).toBeLessThan(out.indexOf("{"));
    expect(out.split(url)).toHaveLength(2);
    expect(out).toContain('/* @import "not-me.css"; */');
  });

  test("keeps CSS written before the import before the framework", () => {
    const out = build("", ["p-4"], "@layer reset;\n");
    expect(out.indexOf("@layer reset;")).toBeGreaterThan(-1);
    expect(out.indexOf("@layer reset;")).toBeLessThan(out.indexOf("@layer theme"));
  });

  test("adds nothing when there is none", () => {
    expect(build("").trimEnd().endsWith("}")).toBe(true);
    expect(build("")).not.toContain("@import");
  });

  test("survives a leftover Tailwind marker", () => {
    const out = build("@tailwind utilities;\n.mine { color: red; }", ["p-4"]);
    expect(out).toContain(".mine { color: red; }");
    expect(out).not.toContain("@tailwind");
    expect(out.split(".p-4 {")).toHaveLength(2);
  });

  test("ignores rules named inside comments and strings", () => {
    for (const note of ["/* from @theme above */", "/* no @tailwind utilities; here */", '.q { content: "@theme {"; }']) {
      const out = build(`${note}\n.mine { color: red; }\n.two { color: blue; }`, ["p-4"]);
      expect(out).toContain(`${note}\n.mine { color: red; }\n.two { color: blue; }`);
      expect(build("", ["p-4"], `${note}\n`)).toContain(".p-4 {");
    }
    expect(compile('/* @import "@whirlwindcss/core"; */\n.mine { color: red; }').build(["p-4"])).not.toContain("@layer theme");
  });

  test("the author's keyframes win over the theme's", () => {
    const out = build("@keyframes spin { to { rotate: 1turn; } }\n.a { animation: spin 1s; }", ["animate-spin"]);
    expect(out.match(/@keyframes spin/g)).toHaveLength(1);
    expect(out).toContain("rotate: 1turn");
  });

  test("declares layer order before imports that join a layer", () => {
    const out = build('@import "./c.css" layer(components);', [], "@layer reset;\n");
    const at = (text: string) => out.indexOf(text);
    expect(at("@layer reset;")).toBeLessThan(at("@layer theme, base, components, utilities;"));
    expect(at("@layer theme, base, components, utilities;")).toBeLessThan(at("@import"));
    expect(at("@import")).toBeLessThan(at("@layer base {"));
  });
});
