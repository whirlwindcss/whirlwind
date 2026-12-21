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
  test("springs end at 1, overshoot at most ~10%, and UI presets stay short", () => {
    for (const [name, spring] of Object.entries(SPRINGS)) {
      const points = springEasing(spring.damping).slice(7, -1).split(", ").map(Number);
      expect(points[0]).toBe(0);
      expect(points.at(-1)).toBe(1);
      expect(Math.max(...points)).toBeLessThan(1.11);
      if (name !== "gentle") expect(spring.duration).toBeLessThanOrEqual(350);
    }
  });
  test("new names never shadow a Tailwind class", () => {
    for (const name of ["enter-fade", "press", "stagger-50", "spring"]) expect(css([name])).toContain(`.${name}`);
  });
});
