import { decl, rule } from "../css";
import { anyColor } from "./backgrounds-gradients";
import { inferDataType, isPositiveInteger } from "./infer-type";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

/**
 * The rest of the typography catalog, ported from Tailwind CSS v4 (MIT):
 * font-variant-numeric, text decoration, indent / vertical-align / tab size,
 * list styles, font-stretch / font-features, placeholder colour and `content`.
 */

const NUMERIC_VALUE =
  "var(--tw-ordinal, ) var(--tw-slashed-zero, ) var(--tw-numeric-figure, ) var(--tw-numeric-spacing, ) var(--tw-numeric-fraction, )";

/** `ordinal`, `slashed-zero`, `lining-nums`, `tabular-nums`, `diagonal-fractions`… combine through variables. */
export function numericVariants({ u, staticUtility }: Kit): void {
  for (const name of ["--tw-ordinal", "--tw-slashed-zero", "--tw-numeric-figure", "--tw-numeric-spacing", "--tw-numeric-fraction"]) {
    u.property(name);
  }
  staticUtility("normal-nums", [["font-variant-numeric", "normal"]]);
  const variants: Array<[string, string]> = [
    ["ordinal", "--tw-ordinal"],
    ["slashed-zero", "--tw-slashed-zero"],
    ["lining-nums", "--tw-numeric-figure"],
    ["oldstyle-nums", "--tw-numeric-figure"],
    ["proportional-nums", "--tw-numeric-spacing"],
    ["tabular-nums", "--tw-numeric-spacing"],
    ["diagonal-fractions", "--tw-numeric-fraction"],
    ["stacked-fractions", "--tw-numeric-fraction"],
  ];
  for (const [name, variable] of variants) {
    staticUtility(name, [
      [variable, name],
      ["font-variant-numeric", NUMERIC_VALUE],
    ]);
  }
}

/**
 * `decoration-wavy` (style), `decoration-2` / `decoration-[3px]` (thickness)
 * and `underline-offset-*`. Decoration colours are registered with the other
 * colour utilities; this handler steps aside for anything that is a colour.
 */
export function decoration(kit: Kit): void {
  const { u, staticUtility, theme, one, resolve } = kit;
  for (const style of ["solid", "double", "dotted", "dashed", "wavy"]) {
    staticUtility(`decoration-${style}`, [["text-decoration-style", style]]);
  }
  staticUtility("decoration-auto", [["text-decoration-thickness", "auto"]]);
  staticUtility("decoration-from-font", [["text-decoration-thickness", "from-font"]]);
  u.functional("decoration", (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") {
      const type = c.value.dataType ?? inferDataType(c.value.value, ["color", "length", "percentage"]);
      if (type !== "length" && type !== "percentage") return null;
      return c.modifier ? null : one("text-decoration-thickness", c.value.value);
    }
    const themed = theme.resolve(c.value.value, ["--text-decoration-thickness"]);
    const value = themed ?? (isPositiveInteger(c.value.value) ? `${c.value.value}px` : null);
    if (value === null || c.modifier) return null;
    return one("text-decoration-thickness", value);
  });

  u.functional("underline-offset", (c) => {
    if (c.value?.kind === "named" && c.value.value === "auto" && !c.negative && !c.modifier) {
      return one("text-underline-offset", "auto");
    }
    const value = resolve(c, {
      themeKeys: ["--text-underline-offset"],
      negative: true,
      bare: (v) => (isPositiveInteger(v) ? `${v}px` : null),
    });
    return value === null ? null : one("text-underline-offset", value);
  });
}

/** `indent-*`, `align-*` (vertical-align), `tab-*` and `hyphens-*`. */
export function textLayout(kit: Kit): void {
  const { u, staticUtility, one, resolve } = kit;
  staticUtility("indent-px", [["text-indent", "1px"]]);
  staticUtility("-indent-px", [["text-indent", "-1px"]]);
  u.functional("indent", (c) => {
    const value = resolve(c, { themeKeys: ["--text-indent", "--spacing"], spacing: true, negative: true });
    return value === null ? null : one("text-indent", value);
  });

  for (const align of ["baseline", "top", "middle", "bottom", "text-top", "text-bottom", "sub", "super"]) {
    staticUtility(`align-${align}`, [["vertical-align", align]]);
  }
  arbitraryOnly(kit, "align", "vertical-align");

  u.functional("tab", (c) => {
    const value = resolve(c, { bare: (v) => (isPositiveInteger(v) ? v : null) });
    return value === null ? null : one("tab-size", value);
  });

  for (const value of ["none", "manual", "auto"]) {
    staticUtility(`hyphens-${value}`, [
      ["-webkit-hyphens", value],
      ["hyphens", value],
    ]);
  }
}

/** `list-inside`, `list-disc`, `list-[upper-roman]`, `list-image-[url(…)]`. */
export function lists(kit: Kit): void {
  const { staticUtility } = kit;
  staticUtility("list-inside", [["list-style-position", "inside"]]);
  staticUtility("list-outside", [["list-style-position", "outside"]]);
  themedWithStatics(kit, "list", "list-style-type", ["--list-style-type"], ["none", "disc", "decimal"]);
  themedWithStatics(kit, "list-image", "list-style-image", ["--list-style-image"], ["none"]);
}

/** `font-stretch-*`, `font-features-[…]` and `placeholder-*` colours. */
export function fontExtras(kit: Kit): void {
  const { u, staticUtility, one, resolve, color } = kit;
  for (const width of [
    "normal",
    "ultra-condensed",
    "extra-condensed",
    "condensed",
    "semi-condensed",
    "semi-expanded",
    "expanded",
    "extra-expanded",
    "ultra-expanded",
  ]) {
    staticUtility(`font-stretch-${width}`, [["font-stretch", width]]);
  }
  u.functional("font-stretch", (c) => {
    const value = resolve(c, { bare: stretchPercentage });
    return value === null ? null : one("font-stretch", value);
  });
  arbitraryOnly(kit, "font-features", "font-feature-settings");

  const placeholder = (value: string): Output => [rule("&::placeholder", [decl("--tw-sort", "placeholder-color"), decl("color", value)])];
  u.functional("placeholder", (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") return anyColor(kit, c.value.value, c.modifier, placeholder);
    return color(c, ["--placeholder-color", "--color"], placeholder);
  });
}

/** Only 50% to 200% are valid font-stretch percentages. */
function stretchPercentage(value: string): string | null {
  if (!value.endsWith("%")) return null;
  const number = value.slice(0, -1);
  if (!isPositiveInteger(number)) return null;
  return Number(number) >= 50 && Number(number) <= 200 ? value : null;
}

/** `content-none` and `content-['→']`, through `--tw-content` so variants can read it. */
export function generatedContent(kit: Kit): void {
  const { u, staticUtility, resolve, many } = kit;
  u.property("--tw-content", "*", '""');
  staticUtility("content-none", [
    ["--tw-content", "none"],
    ["content", "none"],
  ]);
  u.functional("content", (c) => {
    const value = resolve(c, { themeKeys: ["--content"] });
    if (value === null) return null;
    return many([
      ["--tw-content", value],
      ["content", "var(--tw-content)"],
    ]);
  });
}

/** A utility with no theme values: only `root-[…]` works. */
function arbitraryOnly(kit: Kit, root: string, property: string): void {
  kit.u.functional(root, (c) => {
    if (c.value?.kind !== "arbitrary" || c.modifier || c.negative) return null;
    return kit.one(property, c.value.value);
  });
}

/** Theme values and arbitrary values first, then the built-in keywords. */
function themedWithStatics(kit: Kit, root: string, property: string, themeKeys: string[], keywords: string[]): void {
  kit.u.functional(root, (c: Functional) => {
    const value = kit.resolve(c, { themeKeys });
    if (value !== null) return kit.one(property, value);
    if (c.value?.kind !== "named" || c.modifier || c.negative || !keywords.includes(c.value.value)) return null;
    return kit.one(property, c.value.value);
  });
}
