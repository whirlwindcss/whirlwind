import type { Modifier } from "../candidate";
import { decl } from "../css";
import type { Theme } from "../theme";
import type { Functional, Output, Utilities } from "./registry";

/** Shared helpers every utility family is written with. */
export const isNumber = (value: string) => /^\d*\.?\d+$/.test(value);
export const isInteger = (value: string) => /^\d+$/.test(value);
export const isSpacingMultiple = (value: string) => isNumber(value) && Number(value) % 0.25 === 0;

/** Arbitrary values may say what they are; `[color:...]`, `[length:...]`. */
export function looksLike(value: string, type: "color" | "length" | "number" | "image" | "percentage"): boolean {
  switch (type) {
    case "color":
      return (
        /^(#|rgb|hsl|hwb|lab|lch|oklab|oklch|color\(|color-mix|light-dark|currentcolor|transparent|var\()/i.test(value) ||
        /^[a-z]+$/i.test(value)
      );
    case "length":
      return (
        /^-?[\d.]+(px|r?em|%|v[whib]|[sld]v[whib]|v(min|max)|ch|ex|cm|mm|in|pt|pc|q|cq[whib]|fr)?$/.test(value) ||
        /^(calc|min|max|clamp)\(/.test(value) ||
        value === "0"
      );
    case "number":
      return isNumber(value);
    case "image":
      return /^(url|(repeating-)?(linear|radial|conic)-gradient|image-set|cross-fade|element)\(/.test(value);
    case "percentage":
      return /^[\d.]+%$/.test(value);
  }
}

export function createKit(theme: Theme, u: Utilities) {
  const one = (property: string, value: string): Output => [decl(property, value)];
  const many = (pairs: Array<[string, string]>): Output => pairs.map(([p, v]) => decl(p, v));
  const staticUtility = (name: string, pairs: Array<[string, string]>) => u.static(name, () => many(pairs));

  // ------------------------------------------------------------------ values

  /** Applies a sign to a resolved value. */
  const negate = (value: string, negative: boolean) => (negative ? `calc(${value} * -1)` : value);

  type ValueOptions = {
    themeKeys?: string[];
    spacing?: boolean;
    fractions?: boolean;
    negative?: boolean;
    named?: Record<string, string>;
    bare?: (value: string) => string | null;
    arbitraryType?: Parameters<typeof looksLike>[1];
  };

  /** Resolves a candidate's value the way Tailwind would, or null. */
  function resolve(c: Functional, o: ValueOptions): string | null {
    if (!c.value) return null;
    if (c.negative && !o.negative) return null;
    if (c.value.kind === "arbitrary") {
      if (c.modifier) return null;
      if (c.value.dataType && o.arbitraryType && c.value.dataType !== o.arbitraryType) return null;
      return negate(c.value.value, c.negative);
    }
    const named = c.value.value;
    if (o.fractions && c.value.fraction && c.modifier?.kind === "named") {
      const [a, b] = c.value.fraction.split("/");
      if (isInteger(a) && isInteger(b)) return negate(`calc(${a} / ${b} * 100%)`, c.negative);
      return null;
    }
    if (c.modifier) return null;
    if (o.named && named in o.named) return negate(o.named[named], c.negative);
    if (o.themeKeys) {
      const hit = theme.resolve(named, o.themeKeys);
      if (hit) return negate(hit, c.negative);
    }
    if (o.spacing && named === "0") return "0px";
    if (o.spacing && named === "1" && theme.get("--spacing")) return c.negative ? "calc(var(--spacing) * -1)" : "var(--spacing)";
    if (o.spacing && theme.get("--spacing") && isSpacingMultiple(named)) {
      return `calc(var(--spacing) * ${c.negative ? "-" : ""}${named})`;
    }
    if (o.bare) {
      const bare = o.bare(named);
      if (bare !== null) return negate(bare, c.negative);
    }
    return null;
  }

  // ------------------------------------------------------------------ colours

  function withAlpha(value: string, alpha: string): string {
    const asNumber = Number(alpha);
    const percent = Number.isNaN(asNumber) ? alpha : `${asNumber * 100}%`;
    if (percent === "100%") return value;
    return `color-mix(in oklab, ${value} ${percent}, transparent)`;
  }

  function opacity(modifier: Modifier | null): string | null | undefined {
    if (!modifier) return undefined;
    if (modifier.kind === "arbitrary") return modifier.value;
    const themed = theme.resolve(modifier.value, ["--opacity"]);
    if (themed) return themed;
    if (!isNumber(modifier.value) || Number(modifier.value) > 100) return null;
    return `${modifier.value}%`;
  }

  /**
   * A colour declaration. Theme colours with an opacity get an sRGB fallback
   * first, then the oklab version for browsers that support it, exactly as
   * Tailwind emits them.
   */
  function color(c: Functional, themeKeys: string[], build: (value: string) => Output): Output | null {
    if (!c.value || c.negative) return null;
    const alpha = opacity(c.modifier);
    if (alpha === null) return null;

    if (c.value.kind === "arbitrary") {
      if (c.value.dataType && c.value.dataType !== "color") return null;
      if (!c.value.dataType && !looksLike(c.value.value, "color")) return null;
      return build(alpha ? withAlpha(c.value.value, alpha) : c.value.value);
    }

    const named = c.value.value;
    let value: string | null;
    if (named === "inherit") value = alpha ? null : "inherit";
    else if (named === "transparent") value = "transparent";
    else if (named === "current") value = "currentcolor";
    else value = theme.resolve(named, themeKeys);
    if (!value) return null;
    if (!alpha) return build(value);

    return build(withAlpha(value, alpha));
  }

  /**
   * Shadow colours keep their own alpha channel (`shadow-red-500 shadow-xl/20`),
   * so the modern value is mixed again by `--tw-shadow-alpha`.
   */
  function alphaColor(c: Functional, themeKeys: string[], property: string, alphaVar: string): Output | null {
    return color(c, themeKeys, (value) => [decl(property, `color-mix(in oklab, ${value} var(${alphaVar}), transparent)`)]);
  }

  const colorUtility = (root: string, themeKeys: string[], build: (value: string) => Output) =>
    u.functional(root, (c) => color(c, themeKeys, build));

  return {
    u,
    theme,
    isNumber,
    isInteger,
    isSpacingMultiple,
    looksLike,
    one,
    many,
    staticUtility,
    negate,
    resolve,
    withAlpha,
    opacity,
    color,
    alphaColor,
    colorUtility,
  };
}

export type Kit = ReturnType<typeof createKit>;
