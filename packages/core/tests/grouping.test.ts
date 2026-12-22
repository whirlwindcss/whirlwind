import { describe, expect, test } from "bun:test";
import { compile } from "../src/compile";
import { expandGroup } from "../src/group";

const build = (classes: string[]) => {
  const css = compile(`@import "@whirlwindcss/core/theme";\n@whirlwind utilities;`).build(classes);
  return css.slice(css.indexOf("}\n") + 2).trim();
};
/** The rules with every selector reduced to a placeholder, so grouped and written-out output compare. */
const shape = (css: string) => css.replace(/^(\s*)[^\s@{}][^{]*\{/gm, "$1X {");

describe("expandGroup", () => {
  test("not a group", () => {
    expect(expandGroup("hover:text-white")).toBeNull();
    expect(expandGroup("grid-cols-[1fr,auto]")).toBeNull();
  });
  test("one level", () => {
    expect(expandGroup("hover:(text-white,scale-105)")).toEqual(["hover:text-white", "hover:scale-105"]);
  });
  test("nested and stacked variants", () => {
    expect(expandGroup("md:(p-4,hover:(bg-sky-500,text-white))")).toEqual(["md:p-4", "md:hover:bg-sky-500", "md:hover:text-white"]);
    expect(expandGroup("md:dark:(flex,gap-2)")).toEqual(["md:dark:flex", "md:dark:gap-2"]);
  });
  test("commas inside brackets stay", () => {
    expect(expandGroup("md:(grid-cols-[1fr,auto],gap-4)")).toEqual(["md:grid-cols-[1fr,auto]", "md:gap-4"]);
  });
  test("important applies to every member", () => {
    expect(expandGroup("hover:(p-4,m-2)!")).toEqual(["hover:p-4!", "hover:m-2!"]);
  });
  test("invalid groups", () => {
    for (const bad of ["(p-4,m-2)", "hover:()", "hover:(p-4,)", "hover:(,p-4)", "hover:(p-4"]) expect(expandGroup(bad)).toEqual([]);
  });
});

describe("compiled groups", () => {
  test("same CSS as writing the classes out, under one selector", () => {
    const grouped = build(["md:(p-4,hover:(bg-sky-500,text-white))"]);
    const written = build(["md:p-4", "md:hover:bg-sky-500", "md:hover:text-white"]);
    expect(shape(grouped)).toBe(shape(written));
    expect(grouped).toContain(".md\\:\\(p-4\\,hover\\:\\(bg-sky-500\\,text-white\\)\\):hover");
  });
  test("an unknown member drops the whole group", () => {
    expect(build(["hover:(text-white,sclae-105)"])).toBe("");
  });
});

describe("group diagnostics", () => {
  const compiler = compile(`@import "@whirlwindcss/core/theme";\n@whirlwind utilities;`);
  test("a misspelt member gets a suggestion", () => {
    expect(compiler.check("hover:(text-white,sclae-105)")).toEqual([
      'hover:(text-white,sclae-105): unknown class "hover:sclae-105", did you mean "hover:scale-105"?',
    ]);
    expect(compiler.check("md:(flex,itms-center)")[0]).toContain('did you mean "md:items-center"');
  });
  test("malformed groups explain the syntax", () => {
    expect(compiler.check("hover:(p-4,)")[0]).toContain("a group needs variants and members");
  });
  test("valid groups and plain classes have nothing to report", () => {
    expect(compiler.check("hover:(p-4,m-2)")).toEqual([]);
    expect(compiler.check("sclae-105")).toEqual([]);
  });
});
