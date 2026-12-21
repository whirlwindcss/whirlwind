import { anyColor, gradients } from "./backgrounds-gradients";
import { inferDataType } from "./infer-type";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

/** Background utilities, ported from Tailwind CSS v4 (MIT). */
export function backgrounds(kit: Kit): void {
  backgroundShorthand(kit);
  backgroundSize(kit);
  backgroundAttachment(kit);
  backgroundPosition(kit);
  backgroundRepeat(kit);
  kit.staticUtility("bg-none", [["background-image", "none"]]);
  gradients(kit);
  backgroundBox(kit);
  backgroundBlend(kit);
}

/**
 * `bg-*`: a theme colour, a `--background-image` theme value, or an arbitrary
 * value whose type is inferred (image, colour, position, size).
 */
function backgroundShorthand(kit: Kit): void {
  const { u, one, color, theme } = kit;
  u.functional("bg", (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") return arbitraryBackground(kit, c);
    const colored = color(c, ["--background-color", "--color"], (value) => one("background-color", value));
    if (colored || c.modifier) return colored;
    const image = theme.resolve(c.value.value, ["--background-image"]);
    return image ? one("background-image", image) : null;
  });
}

function arbitraryBackground(kit: Kit, c: Functional): Output | null {
  if (c.value?.kind !== "arbitrary") return null;
  const value = c.value.value;
  const type = c.value.dataType ?? inferDataType(value, ["image", "color", "percentage", "position", "bg-size", "length", "url"]);
  switch (type) {
    case "percentage":
    case "position":
      return c.modifier ? null : kit.one("background-position", value);
    case "bg-size":
    case "length":
    case "size":
      return c.modifier ? null : kit.one("background-size", value);
    case "image":
    case "url":
      return c.modifier ? null : kit.one("background-image", value);
    default:
      return anyColor(kit, value, c.modifier, (v) => kit.one("background-color", v));
  }
}

/** A utility that only takes arbitrary values: `bg-size-[…]`, `bg-position-[…]`. */
function arbitraryOnly(kit: Kit, root: string, property: string): void {
  kit.u.functional(root, (c) => {
    if (c.value?.kind !== "arbitrary" || c.modifier || c.negative) return null;
    return kit.one(property, c.value.value);
  });
}

/** `bg-auto`, `bg-cover`, `bg-contain`, `bg-size-[…]`. */
function backgroundSize(kit: Kit): void {
  for (const size of ["auto", "cover", "contain"]) kit.staticUtility(`bg-${size}`, [["background-size", size]]);
  arbitraryOnly(kit, "bg-size", "background-size");
}

/** `bg-fixed`, `bg-local`, `bg-scroll`. */
function backgroundAttachment(kit: Kit): void {
  for (const value of ["fixed", "local", "scroll"]) kit.staticUtility(`bg-${value}`, [["background-attachment", value]]);
}

/** `bg-top-left` is `left top`, the order Tailwind prints. */
function backgroundPosition(kit: Kit): void {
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
  for (const [name, value] of Object.entries(positions)) kit.staticUtility(`bg-${name}`, [["background-position", value]]);
  arbitraryOnly(kit, "bg-position", "background-position");
}

/** `bg-repeat`, `bg-no-repeat`, `bg-repeat-x`, `bg-repeat-round`… */
function backgroundRepeat(kit: Kit): void {
  const repeats: Record<string, string> = {
    repeat: "repeat",
    "no-repeat": "no-repeat",
    "repeat-x": "repeat-x",
    "repeat-y": "repeat-y",
    "repeat-round": "round",
    "repeat-space": "space",
  };
  for (const [name, value] of Object.entries(repeats)) kit.staticUtility(`bg-${name}`, [["background-repeat", value]]);
}

/** `bg-clip-*` and `bg-origin-*`. */
function backgroundBox(kit: Kit): void {
  kit.staticUtility("bg-clip-text", [["background-clip", "text"]]);
  for (const box of ["border", "padding", "content"]) {
    kit.staticUtility(`bg-clip-${box}`, [["background-clip", `${box}-box`]]);
    kit.staticUtility(`bg-origin-${box}`, [["background-origin", `${box}-box`]]);
  }
}

/** `bg-blend-*`: background-blend-mode. */
function backgroundBlend(kit: Kit): void {
  for (const mode of [
    "normal",
    "multiply",
    "screen",
    "overlay",
    "darken",
    "lighten",
    "color-dodge",
    "color-burn",
    "hard-light",
    "soft-light",
    "difference",
    "exclusion",
    "hue",
    "saturation",
    "color",
    "luminosity",
  ]) {
    kit.staticUtility(`bg-blend-${mode}`, [["background-blend-mode", mode]]);
  }
}
