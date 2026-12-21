import { decl } from "../css";
import type { Kit } from "./kit";
import type { Functional } from "./registry";

type Sides = ReadonlyArray<readonly [string, string]>;

const SCROLL_MARGINS: Sides = [
  ["scroll-m", "scroll-margin"],
  ["scroll-mx", "scroll-margin-inline"],
  ["scroll-my", "scroll-margin-block"],
  ["scroll-ms", "scroll-margin-inline-start"],
  ["scroll-me", "scroll-margin-inline-end"],
  ["scroll-mbs", "scroll-margin-block-start"],
  ["scroll-mbe", "scroll-margin-block-end"],
  ["scroll-mt", "scroll-margin-top"],
  ["scroll-mr", "scroll-margin-right"],
  ["scroll-mb", "scroll-margin-bottom"],
  ["scroll-ml", "scroll-margin-left"],
];

const SCROLL_PADDINGS: Sides = [
  ["scroll-p", "scroll-padding"],
  ["scroll-px", "scroll-padding-inline"],
  ["scroll-py", "scroll-padding-block"],
  ["scroll-ps", "scroll-padding-inline-start"],
  ["scroll-pe", "scroll-padding-inline-end"],
  ["scroll-pbs", "scroll-padding-block-start"],
  ["scroll-pbe", "scroll-padding-block-end"],
  ["scroll-pt", "scroll-padding-top"],
  ["scroll-pr", "scroll-padding-right"],
  ["scroll-pb", "scroll-padding-bottom"],
  ["scroll-pl", "scroll-padding-left"],
];

const TOUCH_ACTION = "var(--tw-pan-x, ) var(--tw-pan-y, ) var(--tw-pinch-zoom, )";
const SCROLLBAR_COLOR = "var(--tw-scrollbar-thumb) var(--tw-scrollbar-track)";

/** Scroll margin, scroll padding, snap, scrollbars, touch-action and will-change. */
export function scroll(kit: Kit): void {
  scrollSpacing(kit, SCROLL_MARGINS, "--scroll-margin", true);
  scrollSpacing(kit, SCROLL_PADDINGS, "--scroll-padding", false);
  snap(kit);
  scrollbars(kit);
  touch(kit);
  willChange(kit);
}

/**
 * `scroll-m*` and `scroll-p*`: the spacing scale, `px`, theme keys and
 * arbitrary values. Only scroll margins accept a negative sign.
 */
function scrollSpacing({ u, resolve }: Kit, sides: Sides, themeKey: string, negative: boolean): void {
  const value = (c: Functional): string | null => {
    if (c.value?.kind === "named" && c.value.value === "px" && !c.modifier) {
      if (c.negative && !negative) return null;
      return c.negative ? "-1px" : "1px";
    }
    return resolve(c, { themeKeys: [themeKey, "--spacing"], spacing: true, negative });
  };
  for (const [root, property] of sides) {
    u.functional(root, (c) => {
      const resolved = value(c);
      return resolved === null ? null : [decl(property, resolved)];
    });
  }
}

/** `snap-*`: scroll-snap-type with a shared strictness, align and stop. */
function snap({ u, staticUtility }: Kit): void {
  u.property("--tw-scroll-snap-strictness", "*", "proximity");
  staticUtility("snap-none", [["scroll-snap-type", "none"]]);
  for (const axis of ["x", "y", "both"]) {
    staticUtility(`snap-${axis}`, [["scroll-snap-type", `${axis} var(--tw-scroll-snap-strictness)`]]);
  }
  staticUtility("snap-mandatory", [["--tw-scroll-snap-strictness", "mandatory"]]);
  staticUtility("snap-proximity", [["--tw-scroll-snap-strictness", "proximity"]]);
  staticUtility("snap-align-none", [["scroll-snap-align", "none"]]);
  for (const align of ["start", "end", "center"]) staticUtility(`snap-${align}`, [["scroll-snap-align", align]]);
  staticUtility("snap-normal", [["scroll-snap-stop", "normal"]]);
  staticUtility("snap-always", [["scroll-snap-stop", "always"]]);
}

/** `scrollbar-*`: width, thumb and track colours, and gutter. */
function scrollbars({ u, staticUtility, colorUtility }: Kit): void {
  for (const width of ["auto", "thin", "none"]) staticUtility(`scrollbar-${width}`, [["scrollbar-width", width]]);

  u.property("--tw-scrollbar-thumb", "<color>", "#0000");
  u.property("--tw-scrollbar-track", "<color>", "#0000");
  for (const part of ["thumb", "track"]) {
    colorUtility(`scrollbar-${part}`, ["--color"], (value) => [
      decl(`--tw-scrollbar-${part}`, value),
      decl("scrollbar-color", SCROLLBAR_COLOR),
    ]);
  }

  staticUtility("scrollbar-gutter-auto", [["scrollbar-gutter", "auto"]]);
  staticUtility("scrollbar-gutter-stable", [["scrollbar-gutter", "stable"]]);
  staticUtility("scrollbar-gutter-both", [["scrollbar-gutter", "stable both-edges"]]);
}

/**
 * `touch-pan-*` and `touch-pinch-zoom` compose through three variables.
 * `touch-none` and `touch-manipulation` live in interactivity.ts.
 */
function touch({ u, staticUtility }: Kit): void {
  for (const name of ["--tw-pan-x", "--tw-pan-y", "--tw-pinch-zoom"]) u.property(name);
  staticUtility("touch-auto", [["touch-action", "auto"]]);
  const composed = (variable: string, value: string) =>
    staticUtility(`touch-${value}`, [
      [variable, value],
      ["touch-action", TOUCH_ACTION],
    ]);
  for (const side of ["x", "left", "right"]) composed("--tw-pan-x", `pan-${side}`);
  for (const side of ["y", "up", "down"]) composed("--tw-pan-y", `pan-${side}`);
  composed("--tw-pinch-zoom", "pinch-zoom");
}

/** `will-change-*`: four keywords plus arbitrary values. */
function willChange({ u, staticUtility, resolve }: Kit): void {
  staticUtility("will-change-auto", [["will-change", "auto"]]);
  staticUtility("will-change-scroll", [["will-change", "scroll-position"]]);
  staticUtility("will-change-contents", [["will-change", "contents"]]);
  staticUtility("will-change-transform", [["will-change", "transform"]]);
  u.functional("will-change", (c) => {
    const value = c.value?.kind === "arbitrary" ? resolve(c, {}) : null;
    return value === null ? null : [decl("will-change", value)];
  });
}
