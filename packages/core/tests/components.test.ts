import { describe, expect, test } from "bun:test";
import { compile } from "../src/index";

const START = '@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;';
const COMPONENTS = [
  ...["btn", "card", "input", "badge", "skeleton", "dialog", "menu", "tooltip", "accordion", "toast"],
  ...["tabs", "switch", "drawer", "select", "progress"],
  ...["checkbox", "radio", "slider", "file-input", "field"],
];
const VARIATIONS = {
  btn: ["btn-primary", "btn-danger", "btn-ghost", "btn-sm", "btn-lg"],
  drawer: ["drawer-start", "drawer-bottom"],
  badge: ["badge-primary", "badge-success", "badge-warning", "badge-danger"],
};
const build = (classes: string[], css = START) => compile(css).build(classes);
/** Where a class's own rule starts in the stylesheet. */
const at = (css: string, name: string) => css.indexOf(`  .${name.replace(/[/.]/g, "\\$&")} {`);

describe("components", () => {
  test("every one makes CSS, and none does without the import", () => {
    const all = [...COMPONENTS, ...Object.values(VARIATIONS).flat()];
    for (const name of all) {
      expect(at(build([name]), name)).toBeGreaterThan(-1);
      expect(at(build([name], '@import "@whirlwindcss/core";\n@themes light, dark;'), name)).toBe(-1);
    }
  });

  test("a button's hover color fades in gently, and its press stays quick", () => {
    expect(build(["btn"]).replace(/\s+/g, " ")).toMatch(/transition: scale 120ms [^;]+, background-color 200ms ease;/);
  });

  test("a button's border keeps its color while the background fades", () => {
    expect(build(["btn"])).toMatch(/:where\(:not\(\[class\*="bg-"\], \[class\*="border-"\]\)\) \{\s*background-clip: padding-box;/);
    for (const name of ["btn-primary", "btn-danger", "btn-ghost"]) expect(build([name])).toContain("background-clip: border-box;");
  });

  test("the text of a tooltip does not shift when its motion ends", () => {
    expect(build(["tooltip"])).toMatch(/@media \(hover: hover\) \{\s*[^{}]*\{?\s*will-change: scale/);
  });
  test("a menu and a tooltip that turn around in Safari keep the border, ring, shadow and outline you give them", () => {
    const yours = [
      "border-dashed",
      "ring-2",
      "ring-offset-2",
      "inset-ring-2",
      "shadow-lg",
      "shadow-red-500",
      "inset-shadow-sm",
      "inset-shadow-red-500",
      "outline-2",
    ];
    const starts = [...build(yours).matchAll(/@property (--tw-[\w-]+) \{[^}]*initial-value:/g)];
    expect(starts.length).toBeGreaterThan(5);
    for (const name of ["menu", "tooltip"]) {
      const [css] = build([name]).split("@property");
      for (const [, property] of starts) expect(css).toContain(` ${property}: `);
    }
  });
  test("a finger leaves no hover behind, and never opens a tooltip in place of a tap", () => {
    for (const name of ["menu", "tooltip"]) expect(build([name])).toMatch(/@media \(hover: hover\) \{\s*[^{}]*:hover/);
    expect(build(["btn"])).toMatch(/@media \(pointer: fine\) \{\s*will-change: scale;/);
    expect(build(["toast"])).toContain("env(safe-area-inset-bottom)");
  });

  test("an accordion opens smoothly in Safari, which cannot animate to an automatic height", () => {
    const fallback = build(["accordion"]).split("@supports not (interpolate-size: allow-keywords)")[1] ?? "";
    expect(fallback).toContain("grid-template-rows: auto 0fr");
    expect(fallback).toContain("grid-template-rows: auto 1fr");
    // Closed answers must stay out of reach of the Tab key.
    expect(fallback).toContain("visibility: hidden");
  });

  test("the line under tabs moves in Safari too, which cannot slide it from tab to tab", () => {
    const css = build(["tabs"]);
    expect(css).toContain("@supports (anchor-scope: --a) and (left: anchor(left)) and (interpolate-size: allow-keywords)");
    const fallback = css.split("@supports not (interpolate-size: allow-keywords)")[1] ?? "";
    // The old line leaves toward the new one, and the new one arrives from the old one.
    expect(fallback).toMatch(/scale: 0 1;[^}]*transform-origin: left;/);
    expect(fallback).toMatch(/:has\(~ label > input[^{]*\{\s*transform-origin: right;/);
    // One :has() inside another matches nothing, and says so nowhere.
    expect(fallback).not.toMatch(/:has\(~[^{]*:has\(/);
  });

  test("dialogs, drawers and toasts leave smoothly in Safari, which drops them at once", () => {
    for (const name of ["dialog", "drawer", "toast"]) {
      const fallback = build([name]).split("@supports not (overlay: auto)")[1] ?? "";
      expect(fallback).toMatch(/display: (block|flex);/);
      // Out of the way when closed, and what is inside goes, so its own entrance plays every time.
      expect(build([name])).toContain("visibility: hidden");
      expect(fallback).toMatch(/> :where\(\*\) \{\s*display: none !important;/);
    }
    // Without its button to hold on to, a closing menu would jump across the page.
    expect(build(["menu"])).not.toContain("@supports not (overlay: auto)");
  });

  test("the arrow of a select keeps its shape in Safari", () => {
    const icon = build(["select"]).split("::picker-icon {")[1]?.split("}")[0] ?? "";
    for (const rule of ["box-sizing: border-box", "min-width: 0", "min-height: 0"]) expect(icon).toContain(rule);
  });

  test("any other class comes after them, so it wins", () => {
    const others = ["sr-only", "size-20", "container", "rounded-full", "p-1", "bg-red-500", "m-2", "inset-0", "scale-100", "my-own"];
    const css = build([...others, ...COMPONENTS, ...Object.values(VARIATIONS).flat()], `${START}\n@utility my-own { position: static; }`);
    const last = Math.max(...[...COMPONENTS, ...Object.values(VARIATIONS).flat()].map((name) => css.lastIndexOf(`  .${name} {`)));
    for (const other of others) expect(`${other} last: ${at(css, other) > last}`).toBe(`${other} last: true`);
  });

  test("a second import changes nothing, and conditions on it are refused", () => {
    expect(build(["btn"], `${START}\n@import "@whirlwindcss/core/components";`)).toBe(build(["btn"]));
    expect(() => build([], START.replace('components"', 'components" layer(components)'))).toThrow("nothing can follow the name");
  });

  test("a closed popover or dialog is not kept on the page", () => {
    // Safari keeps an invisible one, which has its own test and the phone check.
    for (const name of ["dialog", "drawer", "menu", "toast"])
      expect(build([name]).split("@supports not (overlay: auto)")[0]).not.toMatch(new RegExp(`  \\.${name} \\{[^}]*\\bdisplay:`));
  });

  test("states add no weight, so a background class also wins on hover", () => {
    for (const name of ["btn", "btn-primary", "btn-danger", "btn-ghost"])
      expect(build([name])).not.toMatch(/(?<!:where\()&:(hover|active)|\.btn[\w-]*:(hover|active)/);
  });

  test("the parts that move stay still with reduced motion", () => {
    const calm = (name: string) => build([name]).split("@media (prefers-reduced-motion: no-preference)")[0];
    expect(calm("drawer")).not.toMatch(/\btranslate:/);
    expect(calm("switch")).not.toMatch(/transition:[^;]*translate/);
    expect(calm("tabs")).not.toMatch(/transition:[^;]*left/);
    expect(calm("progress")).not.toMatch(/transition:|animation:/);
  });

  test("form parts that are switched on show it in high contrast modes, which drop backgrounds and shadows", () => {
    for (const name of ["checkbox", "radio", "slider"]) expect(build([name])).toMatch(/forced-colors: active[\s\S]*Highlight;/);
    // Those modes drop gradients too, and the tick is one.
    expect(build(["checkbox"])).toMatch(/:is\(:checked, :indeterminate\)::before \{\s*background-color: HighlightText;/);
  });

  test("a tick draws itself, a dash is made of the same points, and neither moves with reduced motion", () => {
    const css = build(["checkbox"]);
    const shapes = [...css.matchAll(/clip-path: polygon\(([^)]*)\)/g)].map(([, points]) => points.split(",").length);
    expect(shapes).toEqual([6, 6]);
    expect(css).toMatch(/prefers-reduced-motion: no-preference\) \{[^}]*transition:[^;]*background-size/);
    for (const name of ["checkbox", "radio"]) {
      const calm = build([name]).split("@media (prefers-reduced-motion: no-preference)")[0];
      expect(calm).not.toMatch(/transition:[^;]*(?:background-size|clip-path|scale)/);
    }
  });

  test("fingers get 44 pixels around a checkbox and a radio, and can still scroll past a slider", () => {
    for (const name of ["checkbox", "radio"])
      expect(build([name])).toMatch(/::after \{[^{}]*@media \(pointer: coarse\) \{\s*inset: calc\(var\(--spacing\) \* -3\.25\);/);
    expect(build(["slider"])).toContain("touch-action: pan-y");
    expect(build(["slider"])).toMatch(/pointer: coarse\) \{\s*--ww-knob: 2\.75rem;/);
  });

  test("an error in a field waits until something is wrong", () => {
    const css = build(["field"]);
    // Not in :where(), or a layout class on the error would show it all the time.
    expect(css).toMatch(
      /\.field:not\(\[aria-invalid="true"\], :has\(:user-invalid, \[aria-invalid="true"\]\)\) > \[data-error\] \{\s*display: none;/,
    );
  });

  test("the dot of a radio is there when it is picked, and only then", () => {
    const css = build(["radio"]);
    expect(css).toMatch(/\.radio::before \{[^{}]*opacity: 0%;/);
    expect(css).toMatch(/\.radio:where\(:checked\)::before \{\s*opacity: 100%;\s*scale: 1;/);
  });

  test("a browser without the new select keeps its own list", () => {
    const css = build(["select"]);
    expect(css.indexOf("appearance: base-select")).toBeGreaterThan(css.indexOf("@supports (appearance: base-select)"));
    expect(css.indexOf("::picker")).toBeGreaterThan(css.indexOf("@supports (appearance: base-select)"));
  });

  test("the progress animation is only there when it is used", () => {
    expect(build(["progress"])).toContain("@keyframes ww-progress-pass");
    expect(build(["btn"])).not.toContain("@keyframes ww-progress-pass");
  });

  test("a panel with a layout class still hides, and the open one keeps its layout", () => {
    const css = build(["tabs"]);
    expect(css).toMatch(/\.tabs > label:has\([^{]*:not\(:checked\)\) \+ [^{]*\{\s*display: none;/);
    expect(css.slice(css.indexOf(".tabs {"))).not.toContain("display: block");
  });

  test("a closed drawer with a layout class cannot be clicked", () => {
    expect(build(["drawer"])).toMatch(/dialog:not\(\[open\]\)[^{]*\{\s*visibility: hidden;/);
  });

  test("no two animations share a name", () => {
    const names = [...build([...COMPONENTS, "scroll-progress", "marquee", "cycle", "animate-pulse"]).matchAll(/@keyframes ([\w-]+)/g)].map(
      ([, name]) => name,
    );
    expect(names).toEqual([...new Set(names)]);
  });

  test("variations come after the class they change", () => {
    for (const [base, names] of Object.entries(VARIATIONS)) {
      for (const name of names) {
        const css = build([name, base]);
        expect(css.lastIndexOf(`  .${base} {`)).toBeLessThan(at(css, name));
      }
    }
  });

  test("work under variants and with your own @utility", () => {
    expect(build(["md:btn"])).toContain(".md\\:btn");
    expect(build(["btn"], `${START}\n@utility btn { letter-spacing: 1px; }`)).toContain("letter-spacing: 1px;");
  });

  test("leave no notes behind and add nothing unless used", () => {
    expect(build([])).not.toContain("Ready-made");
    expect(build([])).not.toContain("btn");
  });

  test("ask for a theme when there is none", () => {
    expect(() => build(["btn"], '@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";')).toThrow(
      "like @themes light, dark;",
    );
  });
});
