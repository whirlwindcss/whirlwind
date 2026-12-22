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
      const [before, ...inside] = css([name]).split("@layer utilities")[1].split("@media (prefers-reduced-motion: no-preference)");
      expect(before).not.toContain(`  ${property}`);
      expect(inside.join("")).toContain(property);
    }
  });
  test("Headless UI turns transitions off as it opens, so its opening state holds the start too", () => {
    expect(css(["enter-fade"])).toMatch(/\.enter-fade\[data-closed\]\[data-enter\] \{\s*opacity: 0;/);
    const [before, ...inside] = css(["enter-rise"]).split("@media (prefers-reduced-motion: no-preference)");
    expect(before).not.toContain("[data-enter]");
    expect(inside.join("")).toContain("[data-closed][data-enter]");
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
  test("exits run an animation too, because Radix removes an element that has none", () => {
    const out = css(["exit-fade"]);
    expect(out).toContain("animation: ww-exit var(--tw-duration, var(--ww-exit-duration, 120ms));");
    // Never empty: minifiers drop empty keyframes.
    expect(out).toMatch(/@keyframes ww-exit \{\s*to \{\s*--ww-exit: 1;/);
    expect(css(["enter-fade"])).not.toContain("ww-exit");
    // Only Radix needs it. Anywhere else it would replace an animate-* class for nothing.
    expect(out).toMatch(/\.exit-fade\[data-state="closed"\] \{\s*animation:/);
    expect(out.match(/animation: ww-exit/g)).toHaveLength(1);
  });
  test("with reduced motion only a fade keeps the element waiting", () => {
    const [before] = css(["exit-rise"]).split("@layer utilities")[1].split("@media (prefers-reduced-motion: no-preference)");
    expect(before).not.toContain("ww-exit var(");
  });
  test("exits know how Radix, Base UI and Headless UI mark a closing element", () => {
    const out = css(["exit-fade"]);
    for (const state of ['[data-state="closed"]', "[data-ending-style]", "[data-closed]:not([data-enter])"]) expect(out).toContain(state);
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

describe("motion: cycle", () => {
  test("each line gets the same turn, and only the first shows without animation", () => {
    const out = css(["cycle-4000"]);
    expect(out).toContain("--ww-cycle-turn: 4000ms;");
    expect(css(["cycle"])).toContain("--ww-cycle-turn: 3000ms;");
    expect(out).toMatch(/> :nth-child\(n \+ 2\) \{\s*opacity: 0;/);
    expect(out).toContain(":nth-child(3):last-child) > *");
    expect(out).toMatch(/animation-name: ww-cycle-3;\s*animation-duration: calc\(var\(--ww-cycle-turn\) \* 3\);/);
    // The shorthand would reset the delays and the pause.
    expect(out.split("@layer utilities")[1]).not.toMatch(/\sanimation: /);
  });
  test("one line leaves while the next arrives, whatever the count", () => {
    const out = css(["cycle"]);
    for (let count = 2; count <= 6; count++) {
      const frames = out.slice(out.indexOf(`@keyframes ww-cycle-${count} {`));
      const [shown, leaves, gone] = [...frames.matchAll(/([\d.]+)%/g)].slice(1, 4).map((match) => Number(match[1]));
      expect(leaves).toBeCloseTo(100 / count, 2);
      expect(gone - leaves).toBeCloseTo(shown, 2);
    }
  });
  test("stops while someone is reading it, and only fades with reduced motion", () => {
    const out = css(["cycle"]);
    expect(out).toMatch(/:is\(:hover, :focus-within\) > \* \{\s*animation-play-state: paused;/);
    const [before, inside] = out.split("@layer utilities")[1].split("@media (prefers-reduced-motion: no-preference)");
    expect(before).not.toMatch(/--ww-cycle-(distance|blur):/);
    expect(inside).toContain("--ww-cycle-distance: 0.5em;");
  });
  test("nothing is added when it is not used, and odd values are not classes", () => {
    expect(css(["press"])).not.toContain("ww-cycle");
    expect(css(["cycle-fast"])).not.toContain("ww-cycle");
  });
});

describe("motion: press, stagger, springs", () => {
  test("press scales to 0.97 and is off with reduced motion", () => {
    const out = css(["press"]);
    expect(out).toMatch(/&:active \{\s*scale:/);
    expect(out).toContain("var(--ww-press-scale, 0.97)");
    expect(out).toContain("prefers-reduced-motion: no-preference");
  });
  test("press and btn keep their own layer, so the text does not jump as the press starts and ends", () => {
    const button = compile('@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light;').build(["btn"]);
    for (const out of [css(["press"]), button]) {
      expect(out.split("@media (prefers-reduced-motion: no-preference)")[1]).toMatch(
        /^ \{\s*@media \(pointer: fine\) \{\s*will-change: scale;/,
      );
    }
  });
  test("press and btn keep a hit area of the full size, so a press on the edge still clicks", () => {
    const button = compile('@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light;').build(["btn"]);
    for (const out of [css(["press"]), button]) {
      const [, rest] = out.split(
        ':where(&:active:not(summary, .truncate, [class*="after:"], [class*="morph-"], [class*="overflow-"]))::after {',
      );
      expect(rest.split("}")[0]).toContain("scale: calc(1 / var(--ww-press-scale, 0.97));");
    }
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
    expect(out).toContain(
      ':is([popover]:not(:popover-open), dialog:not([open]), [hidden], [data-state="closed"], [data-ending-style], [data-closed]:not([data-enter]))',
    );
    expect(out).toContain("var(--ww-exit-duration, 120ms)");
    expect(out).toContain("transition-behavior: allow-discrete;");
  });
  test("motion classes share one transition list", () => {
    const lists = new Set(["enter-fade", "exit-fade", "press"].map((name) => /transition-property: ([^;]+)/.exec(css([name]))?.[1]));
    expect(lists.size).toBe(1);
  });
});

describe("motion: fold", () => {
  test("goes between 0fr and 1fr, and is instant with reduced motion", () => {
    const out = css(["fold"]);
    expect(out).toMatch(
      /@media \(prefers-reduced-motion: no-preference\) \{\s*transition-property: grid-template-rows, opacity, display, overlay;/,
    );
    expect(out).toContain('[data-state="closed"]');
    expect(out).toContain("@keyframes ww-exit");
    expect(out.match(/grid-template-rows: 0fr;/g)).toHaveLength(3);
  });
});

describe("motion: scroll", () => {
  test("reveal hides nothing where scroll timelines are missing, or in print", () => {
    const out = css(["scroll-reveal"]);
    expect(out).toMatch(/\.scroll-reveal \{\s*@supports \(animation-timeline: view\(\)\) \{\s*@media screen \{/);
    expect(out).toContain("@keyframes ww-reveal");
    expect(out).toContain("&:is(:focus-visible, :has(:focus-visible))");
  });
  test("progress grows from the start of the line", () => {
    const out = css(["scroll-progress"]);
    expect(out).toContain("animation-timeline: scroll(root);");
    expect(out).toContain(".scroll-progress:dir(rtl)");
    expect(out).toContain("@keyframes ww-progress");
  });
  test("highlight and away show everything where scroll timelines are missing, in print and with focus", () => {
    for (const name of ["scroll-highlight", "scroll-away"]) {
      const out = css([name]);
      expect(out).toMatch(new RegExp(`\\.${name} \\{\\s*@supports \\(animation-timeline: view\\(\\)\\) \\{\\s*@media screen \\{`));
      expect(out).toContain("&:is(:focus-visible, :has(:focus-visible))");
    }
  });
  test("each class covers its own part of the way across the screen", () => {
    expect(css(["scroll-highlight"])).toContain("animation-range: cover 15% cover 40%;");
    expect(css(["scroll-away"])).toContain("animation-range: exit 0% exit 90%;");
    expect(css(["scroll-drift-8"])).toMatch(
      /from \{\s*translate: 0 var\(--ww-drift\);\s*\}\s*to \{\s*translate: 0 calc\(var\(--ww-drift\) \* -1\);/,
    );
  });
  test("drift takes a distance either way, and stays still with reduced motion", () => {
    expect(css(["scroll-drift-8"])).toContain("--ww-drift: calc(var(--spacing) * 8);");
    expect(css(["-scroll-drift-8"])).toContain("--ww-drift: calc(var(--spacing) * -8);");
    expect(css(["scroll-drift-[10vh]"])).toContain("--ww-drift: 10vh;");
    expect(css(["scroll-drift-8"])).toMatch(
      /@media screen \{\s*@media \(prefers-reduced-motion: no-preference\) and \(pointer: fine\) \{\s*--ww-drift/,
    );
    // Moving with the scroll shakes on a phone, so there these only fade.
    for (const name of ["reveal", "away"])
      expect(css([`scroll-${name}`])).toMatch(new RegExp(`no-preference\\) and \\(pointer: fine\\) \\{\\s*--ww-${name}-distance`));
    expect(css(["scroll-drift-8"])).toContain("@keyframes ww-drift");
    for (const bad of ["scroll-drift", "scroll-drift-x"]) expect(css([bad])).not.toContain("ww-drift");
  });
  test("keyframes are written only when used", () => expect(css(["fold"])).not.toContain("ww-reveal"));
});

describe("motion: drawn icons", () => {
  test("follow the button like morph does, and can be set by hand", () => {
    for (const name of ["morph-menu", "morph-plus"]) {
      const out = css([name, "morph-on"]);
      expect(out).toContain('[aria-expanded="true"]');
      expect(out.indexOf(".morph-on")).toBeGreaterThan(0);
      expect(out).toMatch(/no-preference\) \{\s*transition-property: translate, rotate;/);
    }
  });
  test("spin wins over the transition morph sets", () => {
    const out = css(["morph", "morph-spin"]);
    expect(out.indexOf("scale, filter, rotate")).toBeGreaterThan(out.indexOf("opacity, scale, filter;"));
  });
});

describe("motion: easing curves", () => {
  const CURVES: Record<string, string> = {
    "ease-out-quad": "0.25, 0.46, 0.45, 0.94",
    "ease-out-cubic": "0.215, 0.61, 0.355, 1",
    "ease-out-quart": "0.165, 0.84, 0.44, 1",
    "ease-out-quint": "0.23, 1, 0.32, 1",
    "ease-out-expo": "0.19, 1, 0.22, 1",
    "ease-out-circ": "0.075, 0.82, 0.165, 1",
    "ease-in-out-quad": "0.455, 0.03, 0.515, 0.955",
    "ease-in-out-cubic": "0.645, 0.045, 0.355, 1",
    "ease-in-out-quart": "0.77, 0, 0.175, 1",
    "ease-in-out-quint": "0.86, 0, 0.07, 1",
    "ease-in-out-expo": "1, 0, 0, 1",
    "ease-in-out-circ": "0.785, 0.135, 0.15, 0.86",
    "ease-drawer": "0.32, 0.72, 0, 1",
  };
  test("each has a class", () => {
    for (const [name, curve] of Object.entries(CURVES)) {
      const out = css([name]);
      expect(out).toContain(`--${name}: cubic-bezier(${curve});`);
      expect(out).toContain(`transition-timing-function: var(--${name});`);
    }
  });
  test("ease-out itself stays the one Tailwind has", () => {
    expect(css(["ease-out"])).toContain("--ease-out: cubic-bezier(0, 0, 0.2, 1);");
  });
});
