import type { Kit } from "./kit";

/** Interactivity, svg, media utilities: cursor, selection, resize, accent and caret, fill and stroke, object fit. */
export function interactivity(kit: Kit): void {
  const { u, isInteger, one, staticUtility, resolve, colorUtility } = kit;

  for (const cursor of [
    "auto",
    "default",
    "pointer",
    "wait",
    "text",
    "move",
    "help",
    "not-allowed",
    "none",
    "context-menu",
    "progress",
    "cell",
    "crosshair",
    "vertical-text",
    "alias",
    "copy",
    "no-drop",
    "grab",
    "grabbing",
    "all-scroll",
    "col-resize",
    "row-resize",
    "n-resize",
    "e-resize",
    "s-resize",
    "w-resize",
    "ne-resize",
    "nw-resize",
    "se-resize",
    "sw-resize",
    "ew-resize",
    "ns-resize",
    "nesw-resize",
    "nwse-resize",
    "zoom-in",
    "zoom-out",
  ]) {
    staticUtility(`cursor-${cursor}`, [["cursor", cursor]]);
  }
  u.functional("cursor", (c) => {
    const value = resolve(c, { themeKeys: ["--cursor"] });
    return value === null ? null : one("cursor", value);
  });
  for (const value of ["none", "text", "all", "auto"]) {
    staticUtility(`select-${value}`, [
      ["-webkit-user-select", value],
      ["user-select", value],
    ]);
  }
  staticUtility("resize-none", [["resize", "none"]]);
  staticUtility("resize", [["resize", "both"]]);
  staticUtility("resize-x", [["resize", "horizontal"]]);
  staticUtility("resize-y", [["resize", "vertical"]]);
  staticUtility("touch-none", [["touch-action", "none"]]);
  staticUtility("touch-manipulation", [["touch-action", "manipulation"]]);
  staticUtility("appearance-none", [["appearance", "none"]]);
  staticUtility("appearance-auto", [["appearance", "auto"]]);
  colorUtility("fill", ["--fill", "--color"], (value) => one("fill", value));
  staticUtility("fill-none", [["fill", "none"]]);
  colorUtility("stroke", ["--stroke", "--color"], (value) => one("stroke", value));
  staticUtility("stroke-none", [["stroke", "none"]]);
  u.functional("stroke", (c) => {
    const value = resolve(c, { bare: (v) => (isInteger(v) ? v : null) });
    return value === null ? null : one("stroke-width", value);
  });
  staticUtility("accent-auto", [["accent-color", "auto"]]);
  colorUtility("accent", ["--accent-color", "--color"], (value) => one("accent-color", value));
  colorUtility("caret", ["--caret-color", "--color"], (value) => one("caret-color", value));
  colorUtility("decoration", ["--text-decoration-color", "--color"], (value) => one("text-decoration-color", value));
  for (const fit of ["contain", "cover", "fill", "none", "scale-down"]) staticUtility(`object-${fit}`, [["object-fit", fit]]);
  objectPosition(kit);
  colorScheme(kit);
}

/** `object-*` positions: corners read horizontal first (`left top`), plus theme and arbitrary values. */
function objectPosition({ u, one, staticUtility, resolve }: Kit): void {
  const positions: Record<string, string> = {
    top: "top",
    "top-left": "left top",
    "top-right": "right top",
    bottom: "bottom",
    "bottom-left": "left bottom",
    "bottom-right": "right bottom",
    left: "left",
    right: "right",
    center: "center",
  };
  for (const [name, value] of Object.entries(positions)) staticUtility(`object-${name}`, [["object-position", value]]);
  u.functional("object", (c) => {
    const value = resolve(c, { themeKeys: ["--object-position"] });
    return value === null ? null : one("object-position", value);
  });
}

/** `scheme-*` sets color-scheme; `forced-color-adjust-*` opts out of forced colors. */
function colorScheme({ staticUtility }: Kit): void {
  const schemes: Record<string, string> = {
    normal: "normal",
    dark: "dark",
    light: "light",
    "light-dark": "light dark",
    "only-dark": "only dark",
    "only-light": "only light",
  };
  for (const [name, value] of Object.entries(schemes)) staticUtility(`scheme-${name}`, [["color-scheme", value]]);
  staticUtility("forced-color-adjust-none", [["forced-color-adjust", "none"]]);
  staticUtility("forced-color-adjust-auto", [["forced-color-adjust", "auto"]]);
}
