import { describe, expect, test } from "bun:test";
import { parseCandidate } from "../src/candidate";
import { compile } from "../src/compile";

const css = (classes: string[], input = '@import "@whirlwindcss/core";') => compile(input).build(classes);

describe('@import "@whirlwindcss/core"', () => {
  test("emits layers, only the theme variables used, and the utilities", () => {
    const out = css(["p-4", "bg-red-500"]);
    expect(out).toContain("@layer theme, base, components, utilities;");
    expect(out).toContain("--spacing: 0.25rem;");
    expect(out).toContain("--color-red-500:");
    expect(out).not.toContain("--color-blue-500:");
    expect(out).toContain(".p-4 {\n    padding: calc(var(--spacing) * 4);");
  });

  test("@theme adds tokens that classes can use", () => {
    const out = css(["bg-brand"], '@import "@whirlwindcss/core";\n@theme { --color-brand: oklch(60% 0.2 250); }');
    expect(out).toContain("--color-brand: oklch(60% 0.2 250);");
    expect(out).toContain("background-color: var(--color-brand);");
  });

  test("base styles use the theme's fonts, with nothing left for the browser to reject", () => {
    const out = css([], '@import "@whirlwindcss/core";\n@theme { --font-sans: "Geist"; }');
    expect(out).not.toContain("--theme(");
    expect(out).toMatch(/font-family: var\(\s*--default-font-family/);
    expect(out).toContain('--font-sans: "Geist";');
  });

  test("unknown classes produce nothing", () => {
    expect(css(["not-a-class", "bg-nope-500", "p-[]"])).not.toContain("@layer utilities {\n  .");
  });

  test("keyframes ship only when an animation uses them", () => {
    expect(css(["animate-spin"])).toContain("@keyframes spin");
    expect(css(["p-4"])).not.toContain("@keyframes");
  });
});

describe("candidate parser", () => {
  const registry = { hasStatic: (n: string) => n === "flex", hasFunctional: (r: string) => ["bg", "p", "w", "mt"].includes(r) };
  test("splits variants, root, value and modifier", () => {
    expect(parseCandidate("md:hover:bg-red-500/50", registry)).toMatchObject({
      kind: "functional",
      root: "bg",
      variants: ["md", "hover"],
      value: { kind: "named", value: "red-500" },
      modifier: { kind: "named", value: "50" },
    });
  });
  test("keeps brackets whole and spaces math", () => {
    expect(parseCandidate("w-[calc(100%-2rem)]", registry)).toMatchObject({ value: { kind: "arbitrary", value: "calc(100% - 2rem)" } });
    expect(parseCandidate("w-[var(--a-b)]", registry)).toMatchObject({ value: { value: "var(--a-b)" } });
  });
  test("reads negative and important", () => {
    expect(parseCandidate("-mt-2!", registry)).toMatchObject({ negative: true, important: true });
  });
});
