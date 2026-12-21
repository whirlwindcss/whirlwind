import type { Modifier } from "../candidate";
import { segment } from "../candidate";
import { replaceShadowColors } from "../color-fallback";
import { atRule, decl } from "../css";
import { isColor } from "../vendor/is-color";
import { hasMathFn } from "../vendor/math-operators";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

/**
 * Helpers shared by the border and effect families, ported from Tailwind CSS
 * (MIT) so arbitrary values are classified and coloured the way it does.
 */

export type DataType = "color" | "length" | "line-width" | "number" | "percentage";

const HAS_NUMBER = /[+-]?\d*\.?\d+(?:[eE][+-]?\d+)?/.source;
const IS_NUMBER = new RegExp(`^${HAS_NUMBER}$`);
const IS_PERCENTAGE = new RegExp(`^${HAS_NUMBER}%$`);
const LENGTH_UNITS =
  "cm|mm|Q|in|pc|pt|px|em|ex|ch|cap|ic|rem|rex|rch|rcap|ric|lh|rlh|vw|vh|vmin|vmax|vb|vi|svw|svh|svi|svb|svmin|svmax|lvw|lvh|lvi|lvb|lvmin|lvmax|dvw|dvh|dvi|dvb|dvmin|dvmax|cqw|cqh|cqi|cqb|cqmin|cqmax";
const IS_LENGTH = new RegExp(`^${HAS_NUMBER}(${LENGTH_UNITS})$`);

const isNumberType = (value: string) => IS_NUMBER.test(value) || hasMathFn(value);
const isLengthType = (value: string) => IS_LENGTH.test(value) || /^(--spacing)\(/i.test(value) || hasMathFn(value);

const CHECKS: Record<DataType, (value: string) => boolean> = {
  color: isColor,
  length: isLengthType,
  "line-width": (value) =>
    segment(value, " ").every((part) => isLengthType(part) || isNumberType(part) || ["thin", "medium", "thick"].includes(part)),
  number: isNumberType,
  percentage: (value) => IS_PERCENTAGE.test(value) || hasMathFn(value),
};

/** Tailwind's inferDataType: the first type the value satisfies, never for a bare var(). */
export function inferType(value: string, types: DataType[]): DataType | null {
  if (value.startsWith("var(")) return null;
  return types.find((type) => CHECKS[type](value)) ?? null;
}

/** A non-negative multiple of 0.25 written without stray zeros: `50`, `2.5`. Opacity and spacing steps. */
export function isQuarterMultiple(value: string): boolean {
  const num = Number(value);
  return num >= 0 && num % 0.25 === 0 && String(num) === value;
}

/** Tailwind's isValidOpacityValue. */
export const isValidOpacity = isQuarterMultiple;

export const isPositiveInteger = (value: string) => /^\d+$/.test(value) && String(Number(value)) === value;

/** The opacity a shadow modifier asks for: `/20` is `20%`, `/[0.2]` stays as written. */
export function shadowAlpha(modifier: Modifier | null): string | undefined {
  if (!modifier) return undefined;
  if (modifier.kind === "arbitrary") return modifier.value;
  return isValidOpacity(modifier.value) ? `${modifier.value}%` : undefined;
}

/** `oklab(from <color> l a b / <alpha>)`: replaces a colour's own alpha. */
function replaceAlpha(value: string, alpha: string): string {
  const asNumber = Number(alpha);
  return `oklab(from ${value} l a b / ${Number.isNaN(asNumber) ? alpha : `${asNumber * 100}%`})`;
}

export function createColorTools(kit: Kit) {
  const { theme, withAlpha } = kit;

  /** Tailwind's asColor: applies an opacity modifier, or null when it is invalid. */
  function asColor(value: string, modifier: Modifier | null): string | null {
    if (!modifier) return value;
    if (modifier.kind === "arbitrary") return withAlpha(value, modifier.value);
    const themed = theme.resolve(modifier.value, ["--opacity"]);
    if (themed) return withAlpha(value, themed);
    return isValidOpacity(modifier.value) ? withAlpha(value, `${modifier.value}%`) : null;
  }

  /** Tailwind's resolveThemeColor for a named value. */
  function themeColor(c: Functional, themeKeys: string[]): string | null {
    if (c.value?.kind !== "named") return null;
    const named = c.value.value;
    let value: string | null;
    if (named === "inherit") value = c.modifier ? null : "inherit";
    else if (named === "transparent") value = "transparent";
    else if (named === "current") value = "currentcolor";
    else value = theme.resolve(named, themeKeys);
    return value ? asColor(value, c.modifier) : null;
  }

  /** Rewrites each shadow colour through `inject`, swapping its alpha when a modifier asks. */
  function replaceColors(value: string, alpha: string | undefined, inject: (color: string) => string, state: { fallback: boolean }) {
    return replaceShadowColors(value, (color) => {
      if (alpha === undefined) return inject(color);
      if (color.startsWith("current")) return inject(withAlpha(color, alpha));
      if (color.startsWith("var(") || alpha.startsWith("var(")) state.fallback = true;
      return inject(replaceAlpha(color, alpha));
    });
  }

  const LAB_SUPPORTS = "(color: lab(from red l a b))";

  /** Tailwind's alphaReplacedShadowProperties. */
  function shadowProperty(property: string, value: string, alpha: string | undefined, inject: (c: string) => string, prefix = ""): Output {
    const state = { fallback: false };
    const replaced = replaceColors(value, alpha, inject, state);
    const withPrefix = (shadows: string) =>
      prefix
        ? segment(shadows, ",")
            .map((part) => `${prefix.trim()} ${part.trim()}`)
            .join(", ")
        : shadows;
    if (!state.fallback) return [decl(property, withPrefix(replaced))];
    return [
      decl(property, withPrefix(replaceShadowColors(value, inject))),
      atRule("supports", LAB_SUPPORTS, [decl(property, withPrefix(replaced))]),
    ];
  }

  /** Tailwind's alphaReplacedDropShadowProperties: each shadow wrapped in drop-shadow(). */
  function dropShadowProperty(property: string, value: string, alpha: string | undefined, inject: (c: string) => string): Output {
    const state = { fallback: false };
    const wrap = (map: (part: string) => string) =>
      segment(value, ",")
        .map((part) => `drop-shadow(${map(part)})`)
        .join(" ");
    const replaced = wrap((part) => replaceColors(part, alpha, inject, state));
    if (!state.fallback) return [decl(property, replaced)];
    return [
      decl(
        property,
        wrap((part) => replaceShadowColors(part, inject)),
      ),
      atRule("supports", LAB_SUPPORTS, [decl(property, replaced)]),
    ];
  }

  return { asColor, themeColor, shadowProperty, dropShadowProperty };
}

export type ColorTools = ReturnType<typeof createColorTools>;

type FunctionalDescription = {
  themeKeys?: string[];
  /** Used when the class has no value; otherwise the bare theme key is used. */
  defaultValue?: string | null;
  negative?: boolean;
  bare?: (value: string) => string | null;
  staticValues?: Record<string, () => Output>;
  handle: (value: string) => Output | null;
};

/** Tailwind's functionalUtility: theme keys, arbitrary values, bare values, negation. */
export function functionalUtility(kit: Kit, root: string, desc: FunctionalDescription): void {
  const { u, theme, negate } = kit;
  u.functional(root, (c) => {
    if (c.negative && !desc.negative) return null;
    let value: string | null;
    if (!c.value) {
      if (c.modifier) return null;
      // A bare key such as `--blur` lives in Tailwind's inline reference theme, so it is inlined.
      value = desc.defaultValue !== undefined ? desc.defaultValue : (desc.themeKeys?.map((key) => theme.get(key)).find(Boolean) ?? null);
    } else if (c.value.kind === "arbitrary") {
      if (c.modifier) return null;
      value = c.value.value;
    } else {
      value = theme.resolve(c.value.value, desc.themeKeys ?? []);
      if (value !== null && c.modifier) return null;
      if (value === null && desc.bare) {
        value = desc.bare(c.value.value);
        if (value !== null && !value.includes("/") && c.modifier) return null;
      }
      if (value === null && !c.negative && desc.staticValues && !c.modifier) {
        if (Object.hasOwn(desc.staticValues, c.value.value)) return desc.staticValues[c.value.value]();
      }
    }
    if (value === null) return null;
    return desc.handle(negate(value, c.negative));
  });
}
