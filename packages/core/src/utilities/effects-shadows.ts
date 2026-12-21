import { decl } from "../css";
import { type ColorTools, inferType, isPositiveInteger, shadowAlpha } from "./effects-color";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

/** box-shadow composes five layers so shadows and rings stack. */
export const BOX_SHADOW =
  "var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)";
const NULL_SHADOW = "0 0 #0000";

type ShadowFamily = {
  root: string;
  /** The declaration that carries the shadow itself. */
  property: string;
  colorVar: string;
  alphaVar: string;
  /** `--shadow`: the bare key and the prefix of the size keys. */
  sizeKey: string;
  colorKeys: string[];
  none: Output;
  /** Declarations after the shadow, such as `box-shadow`. */
  tail: Output;
  /** Arbitrary inset shadows get `inset` in front of every shadow. */
  arbitraryPrefix?: string;
};

/**
 * Shadow families: shadow, inset-shadow and text-shadow. Each takes a size
 * (`shadow-lg`, with an optional `/20` alpha), a colour (`shadow-red-500/50`),
 * `none`, `inherit`, `initial`, or an arbitrary shadow or colour.
 */
function shadowFamily(kit: Kit, tools: ColorTools, f: ShadowFamily): void {
  const { u, theme, withAlpha } = kit;
  const inject = (color: string) => `var(${f.colorVar}, ${color})`;
  const colored = (value: string): Output => [decl(f.colorVar, withAlpha(value, `var(${f.alphaVar})`))];

  const sized = (c: Functional, value: string, prefix = ""): Output | null => {
    const alpha = shadowAlpha(c.modifier);
    if (c.modifier && !alpha) return null;
    return [...(alpha ? [decl(f.alphaVar, alpha)] : []), ...tools.shadowProperty(f.property, value, alpha, inject, prefix), ...f.tail];
  };

  u.static(`${f.root}-initial`, () => [decl(f.colorVar, "initial")]);
  u.functional(f.root, (c) => {
    if (c.negative) return null;
    if (!c.value) {
      const value = theme.get(f.sizeKey);
      return value === undefined ? null : sized(c, value);
    }
    if (c.value.kind === "arbitrary") {
      const value = c.value.value;
      if ((c.value.dataType ?? inferType(value, ["color"])) === "color") {
        const color = tools.asColor(value, c.modifier);
        return color === null ? null : colored(color);
      }
      return sized(c, value, f.arbitraryPrefix);
    }
    const named = c.value.value;
    if (named === "none") return c.modifier ? null : f.none;
    if (named === "inherit") return c.modifier ? null : [decl(f.colorVar, "inherit")];
    const size = theme.get(`${f.sizeKey}-${named}`);
    if (size) return sized(c, size);
    const color = tools.themeColor(c, f.colorKeys);
    return color ? colored(color) : null;
  });
}

/** Registers every shadow and ring custom property Tailwind declares with @property. */
function registerProperties(kit: Kit): void {
  const { u } = kit;
  u.property("--tw-shadow", "*", NULL_SHADOW);
  u.property("--tw-shadow-color");
  u.property("--tw-shadow-alpha", "<percentage>", "100%");
  u.property("--tw-inset-shadow", "*", NULL_SHADOW);
  u.property("--tw-inset-shadow-color");
  u.property("--tw-inset-shadow-alpha", "<percentage>", "100%");
  u.property("--tw-ring-color");
  u.property("--tw-ring-shadow", "*", NULL_SHADOW);
  u.property("--tw-inset-ring-color");
  u.property("--tw-inset-ring-shadow", "*", NULL_SHADOW);
  u.property("--tw-ring-inset");
  u.property("--tw-ring-offset-width", "<length>", "0px");
  u.property("--tw-ring-offset-color", "*", "#fff");
  u.property("--tw-ring-offset-shadow", "*", NULL_SHADOW);
  u.property("--tw-text-shadow-color");
  u.property("--tw-text-shadow-alpha", "<percentage>", "100%");
}

/** Box, inset and text shadows. */
export function shadows(kit: Kit, tools: ColorTools): void {
  registerProperties(kit);
  const boxShadow = decl("box-shadow", BOX_SHADOW);
  shadowFamily(kit, tools, {
    root: "shadow",
    property: "--tw-shadow",
    colorVar: "--tw-shadow-color",
    alphaVar: "--tw-shadow-alpha",
    sizeKey: "--shadow",
    colorKeys: ["--box-shadow-color", "--color"],
    none: [decl("--tw-shadow", NULL_SHADOW), boxShadow],
    tail: [boxShadow],
  });
  shadowFamily(kit, tools, {
    root: "inset-shadow",
    property: "--tw-inset-shadow",
    colorVar: "--tw-inset-shadow-color",
    alphaVar: "--tw-inset-shadow-alpha",
    sizeKey: "--inset-shadow",
    colorKeys: ["--box-shadow-color", "--color"],
    none: [decl("--tw-inset-shadow", `inset ${NULL_SHADOW}`), boxShadow],
    tail: [boxShadow],
    arbitraryPrefix: "inset",
  });
  shadowFamily(kit, tools, {
    root: "text-shadow",
    property: "text-shadow",
    colorVar: "--tw-text-shadow-color",
    alphaVar: "--tw-text-shadow-alpha",
    sizeKey: "--text-shadow",
    colorKeys: ["--text-shadow-color", "--color"],
    none: [decl("text-shadow", "none")],
    tail: [],
  });
}

type RingFamily = {
  root: string;
  colorVar: string;
  /** Builds the shadow declarations for a width. */
  shadow: (width: string) => Output;
  widthKeys: string[];
  colorKeys: string[];
  defaultWidth: string | null;
};

/** A ring-like utility: a width (`ring-2`, `ring-[3px]`) or a colour (`ring-red-500/50`). */
function ringFamily(kit: Kit, tools: ColorTools, f: RingFamily): void {
  const { u, theme } = kit;
  u.functional(f.root, (c) => {
    if (c.negative) return null;
    if (!c.value) {
      if (c.modifier || f.defaultWidth === null) return null;
      return f.shadow(f.defaultWidth);
    }
    if (c.value.kind === "arbitrary") {
      const value = c.value.value;
      if ((c.value.dataType ?? inferType(value, ["color", "length"])) === "length") return c.modifier ? null : f.shadow(value);
      const color = tools.asColor(value, c.modifier);
      return color === null ? null : [decl(f.colorVar, color)];
    }
    const color = tools.themeColor(c, f.colorKeys);
    if (color) return [decl(f.colorVar, color)];
    if (c.modifier) return null;
    const width = theme.resolve(c.value.value, f.widthKeys) ?? (isPositiveInteger(c.value.value) ? `${c.value.value}px` : null);
    return width === null ? null : f.shadow(width);
  });
}

/** Rings: outer rings, inset rings and the offset between ring and element. */
export function rings(kit: Kit, tools: ColorTools): void {
  const { theme, staticUtility } = kit;
  const boxShadow = decl("box-shadow", BOX_SHADOW);
  const ringColor = theme.get("--default-ring-color") ?? "currentcolor";
  const offsetShadow = "var(--tw-ring-inset, ) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color)";

  staticUtility("ring-inset", [["--tw-ring-inset", "inset"]]);
  ringFamily(kit, tools, {
    root: "ring",
    colorVar: "--tw-ring-color",
    shadow: (width) => [
      decl(
        "--tw-ring-shadow",
        `var(--tw-ring-inset, ) 0 0 0 calc(${width} + var(--tw-ring-offset-width)) var(--tw-ring-color, ${ringColor})`,
      ),
      boxShadow,
    ],
    widthKeys: ["--ring-width"],
    colorKeys: ["--ring-color", "--color"],
    defaultWidth: theme.get("--default-ring-width") ?? "1px",
  });
  ringFamily(kit, tools, {
    root: "inset-ring",
    colorVar: "--tw-inset-ring-color",
    shadow: (width) => [decl("--tw-inset-ring-shadow", `inset 0 0 0 ${width} var(--tw-inset-ring-color, currentcolor)`), boxShadow],
    widthKeys: ["--ring-width"],
    colorKeys: ["--ring-color", "--color"],
    defaultWidth: "1px",
  });
  ringOffset(kit, tools, offsetShadow);
}

/** ring-offset: a width is checked before a colour, unlike the rings themselves. */
function ringOffset(kit: Kit, tools: ColorTools, offsetShadow: string): void {
  const { u, theme } = kit;
  const width = (value: string): Output => [decl("--tw-ring-offset-width", value), decl("--tw-ring-offset-shadow", offsetShadow)];
  u.functional("ring-offset", (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") {
      const value = c.value.value;
      if ((c.value.dataType ?? inferType(value, ["color", "length"])) === "length") return c.modifier ? null : width(value);
      const color = tools.asColor(value, c.modifier);
      return color === null ? null : [decl("--tw-ring-offset-color", color)];
    }
    const themed =
      theme.resolve(c.value.value, ["--ring-offset-width"]) ?? (isPositiveInteger(c.value.value) ? `${c.value.value}px` : null);
    if (themed !== null) return c.modifier ? null : width(themed);
    const color = tools.themeColor(c, ["--ring-offset-color", "--color"]);
    return color ? [decl("--tw-ring-offset-color", color)] : null;
  });
}
