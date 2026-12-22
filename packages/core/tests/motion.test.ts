import { describe, expect, test } from "bun:test";
import { compile } from "../src/compile";
import { SPRINGS, springEasing } from "../src/motion/spring";

const css = (classes: string[]) => compile('@import "@whirlwindcss/core";').build(classes);

describe("motion: entrances", () => {
  test("movement starts in @starting-style, only without reduced motion", () => {
    const out = css(["enter-rise"]);
    expect(out).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*@starting-style \{\s*translate:/);
  });
  test("fades stay with reduced motion, since nothing moves", () => {
    for (const name of ["enter-fade", "exit-fade"]) {
      const out = css([name]).split("@layer utilities")[1];
      expect(out).toContain("opacity: 0;");
      expect(out).not.toContain("prefers-reduced-motion");
    }
  });
  test("exits that move are off with reduced motion too", () => {
    for (const [name, property] of [
      ["exit-rise", "translate: "],
      ["exit-scale", "scale: "],
      ["exit-blur", "filter: "],
    ]) {
      const [before, inside] = css([name]).split("@layer utilities")[1].split("@media (prefers-reduced-motion: no-preference)");
      expect(before).not.toContain(`  ${property}`);
      expect(inside).toContain(property);
    }
  });
  test("a parent can hand entrances to its children", () => {
    const out = css(["*:(enter-fade,enter-rise)"]);
    expect(out).toContain("@starting-style");
    expect(out).toContain(" > *)");
  });
  test("distance can be the element's own size", () => {
    expect(css(["enter-distance-full"])).toContain("--ww-enter-distance: 100%;");
    expect(css(["exit-distance-full"])).toContain("--ww-exit-distance: 100%;");
  });
  test("entrances stay under 300 ms and ease out", () => {
    const out = css(["enter-rise"]);
    expect(out).toContain("var(--ww-enter-duration, 180ms)");
    expect(out).toContain("cubic-bezier(0.23, 1, 0.32, 1)");
  });
  test("scale starts at 0.95, never 0", () => {
    expect(css(["enter-scale"])).toContain("scale: 0.95;");
  });
  test("work under variants", () => {
    expect(css(["md:enter-fade"])).toContain("@media (width >= 48rem)");
  });
});

describe("motion: morph", () => {
  test("stacks two icons and shows the second when its button is on", () => {
    const out = css(["morph"]);
    expect(out).toContain("grid-area: 1 / 1;");
    for (const state of ['[aria-expanded="true"]', '[aria-pressed="true"]', '[data-state="open"]']) expect(out).toContain(state);
    expect(out).toMatch(/:where\([^{]+\) > :where\(\.morph\) \{\s*--ww-morph: 1;/);
  });
  test("only fades with reduced motion", () => {
    const out = css(["morph"]);
    const moving = out.match(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n {4}\}/)?.[0] ?? "";
    expect(moving).toContain("scale:");
    expect(moving).toContain("filter:");
    const always = out.replace(moving, "");
    expect(always).toContain("opacity: var(--ww-morph, 0);");
    expect(always).not.toMatch(/^\s*(scale|filter):/m);
  });
  test("starts off, and every state weighs nothing, so morph-off wins even beside md:morph", () => {
    const out = css(["md:morph", "morph-off"]);
    const setters = [...out.matchAll(/^\s*(.+) \{\s*--ww-morph: (\d);/gm)].map(([, selector, value]) => [selector, value]);
    expect(setters).toContainEqual([":where(.md\\:morph)", "0"]);
    expect(setters).toContainEqual([".morph-off", "0"]);
    const states = setters.filter(([, value]) => value === "1").map(([selector]) => selector);
    expect(states).toHaveLength(2);
    for (const selector of states) expect(selector.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "").trim()).toMatch(/^>?$/);
  });
  test("morph-on under a variant comes after morph, so it wins", () => {
    const out = css(["group-has-open:morph-on", "morph"]);
    expect(out.indexOf("morph-on")).toBeGreaterThan(out.indexOf(".morph {"));
  });
});

describe("motion: press, stagger, springs", () => {
  test("press scales to 0.97 and is off with reduced motion", () => {
    const out = css(["press"]);
    expect(out).toMatch(/&:active \{\s*scale:/);
    expect(out).toContain("var(--ww-press-scale, 0.97)");
    expect(out).toContain("prefers-reduced-motion: no-preference");
  });
  test("with reduced motion nothing moves, scales or waits", () => {
    for (const [name, property] of [
      ["press", "scale:"],
      ["stagger-40", "transition-delay:"],
    ]) {
      const [before, inside] = css([name]).split("@layer utilities")[1].split("@media (prefers-reduced-motion: no-preference)");
      expect(before).not.toContain(property);
      expect(inside).toContain(property);
    }
  });

  test("stagger steps children and uses sibling-index() when supported", () => {
    const out = css(["stagger-40"]);
    expect(out).toContain("& > :nth-child(3)");
    expect(out).toContain("calc(40ms * 2)");
    expect(out).toContain("sibling-index()");
  });
  test("stagger never delays an answer to the pointer, the keyboard or a close", () => {
    const out = css(["stagger-40"]);
    const reset = out.slice(out.lastIndexOf("& > :is("));
    for (const state of [":hover", ":active", ":focus-within", "[hidden]", '[data-state="closed"]']) expect(reset).toContain(state);
    expect(reset).toContain("transition-delay: 0s;");
  });
  test("spring presets end at 1, overshoot at most ~5%, and stay short", () => {
    for (const spring of Object.values(SPRINGS)) {
      const points = springEasing(spring.bounce).slice(7, -1).split(", ").map(Number);
      expect(points[0]).toBe(0);
      expect(points.at(-1)).toBe(1);
      expect(Math.max(...points)).toBeLessThan(1.06);
      expect(spring.duration).toBeLessThanOrEqual(300);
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
    for (const name of ["enter-fade", "exit-fade", "press", "stagger-50", "spring"]) expect(css([name])).toContain(`.${name}`);
  });
});

describe("motion: exits", () => {
  test("exits target only states CSS can see, and are faster than entrances", () => {
    const out = css(["exit-fade"]);
    expect(out).toContain(':is([popover]:not(:popover-open), dialog:not([open]), [hidden], [data-state="closed"])');
    expect(out).toContain("var(--ww-exit-duration, 120ms)");
    expect(out).toContain("transition-behavior: allow-discrete;");
  });
  test("motion classes share one transition list", () => {
    const lists = new Set(["enter-fade", "exit-fade", "press"].map((name) => /transition-property: ([^;]+)/.exec(css([name]))?.[1]));
    expect(lists.size).toBe(1);
  });
});
