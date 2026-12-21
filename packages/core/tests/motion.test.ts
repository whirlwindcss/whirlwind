import { describe, expect, test } from "bun:test";
import { compile } from "../src/compile";
import { SPRINGS, springEasing } from "../src/motion/spring";

const css = (classes: string[]) => compile('@import "@whirlwindcss/core";').build(classes);

describe("motion: entrances", () => {
  test("start state lives in @starting-style, only without reduced motion", () => {
    const out = css(["enter-fade"]);
    expect(out).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*@starting-style \{\s*opacity: 0;/);
  });
  test("entrances stay under 300 ms and ease out", () => {
    const out = css(["enter-rise"]);
    expect(out).toContain("var(--ww-enter-duration, 200ms)");
    expect(out).toContain("cubic-bezier(0.23, 1, 0.32, 1)");
  });
  test("scale starts at 0.95, never 0", () => {
    expect(css(["enter-scale"])).toContain("scale: 0.95;");
  });
  test("work under variants", () => {
    expect(css(["md:enter-fade"])).toContain("@media (width >= 48rem)");
  });
});

describe("motion: press, stagger, springs", () => {
  test("press scales to 0.97 and is off with reduced motion", () => {
    const out = css(["press"]);
    expect(out).toContain(".press:active");
    expect(out).toContain("var(--ww-press-scale, 0.97)");
    expect(out).toContain("prefers-reduced-motion: reduce");
  });
  test("stagger steps children and uses sibling-index() when supported", () => {
    const out = css(["stagger-40"]);
    expect(out).toContain(".stagger-40 > :nth-child(3)");
    expect(out).toContain("calc(40ms * 2)");
    expect(out).toContain("sibling-index()");
  });
  test("spring presets end at 1, overshoot at most ~5%, and stay short", () => {
    for (const spring of Object.values(SPRINGS)) {
      const points = springEasing(spring.bounce).slice(7, -1).split(", ").map(Number);
      expect(points[0]).toBe(0);
      expect(points.at(-1)).toBe(1);
      expect(Math.max(...points)).toBeLessThan(1.06);
      expect(spring.duration).toBeLessThanOrEqual(400);
    }
  });
  test("bounce 0 never overshoots", () => {
    const points = springEasing(0).slice(7, -1).split(", ").map(Number);
    expect(Math.max(...points)).toBeLessThanOrEqual(1);
  });
  test("spring durations, custom values and reduced motion", () => {
    expect(css(["spring-bouncy/500"])).toContain("transition-duration: 500ms;");
    expect(css(["spring/[1.2s]"])).toContain("transition-duration: 1200ms;");
    expect(css(["spring-[0.3,400ms]"])).toContain("transition-duration: 400ms;");
    expect(css(["spring-soft"])).toMatch(/prefers-reduced-motion: reduce\) \{\s*transition-duration: 0s/);
    for (const bad of ["spring-nope", "spring-[2,1s]", "spring-bouncy/abc"]) expect(css([bad])).not.toContain("linear(");
  });
  test("spring presets come from the theme", () => {
    const themed = compile('@import "@whirlwindcss/core";\n@theme { --spring-wobbly: 0.5; --spring-wobbly--duration: 450ms; }').build([
      "spring-wobbly",
    ]);
    expect(themed).toContain("transition-duration: 450ms;");
  });
  test("new names never shadow a Tailwind class", () => {
    for (const name of ["enter-fade", "exit-fade", "press", "lift", "stagger-50", "spring"]) expect(css([name])).toContain(`.${name}`);
  });
});

describe("motion: exits and lift", () => {
  test("exits target only states CSS can see, and are faster than entrances", () => {
    const out = css(["exit-fade"]);
    expect(out).toContain(':is([popover]:not(:popover-open), dialog:not([open]), [hidden], [data-state="closed"])');
    expect(out).toContain("var(--ww-exit-duration, 150ms)");
    expect(out).toContain("transition-behavior: allow-discrete;");
    expect(out).toMatch(/no-preference\) \{\s*opacity: 0;/);
  });
  test("lift needs a real hover and turns off with reduced motion", () => {
    const out = css(["lift"]);
    expect(out).toContain("(hover: hover) and (pointer: fine)");
    expect(out).toContain("var(--ww-lift-distance, -2px)");
    expect(out).toContain("prefers-reduced-motion: reduce");
  });
  test("motion classes share one transition list", () => {
    const lists = new Set(
      ["enter-fade", "exit-fade", "press", "lift"].map((name) => /transition-property: ([^;]+)/.exec(css([name]))?.[1]),
    );
    expect(lists.size).toBe(1);
  });
});
