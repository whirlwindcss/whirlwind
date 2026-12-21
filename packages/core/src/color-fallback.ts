import { segment } from "./candidate";
import { atRule, type Node } from "./css";
import type { Theme } from "./theme";
import { isNamedColor } from "./vendor/is-color";

/**
 * Browsers without color-mix() still need a colour. Every declaration whose
 * value mixes a var() gets a fallback first: theme variables inlined and the
 * mix done in sRGB, or, when a variable can't be resolved, the plain colour.
 * The original follows inside @supports. Output matches Tailwind CSS v4.
 */
export function addColorFallbacks(nodes: Node[], theme: Theme): Node[] {
  const out: Node[] = [];
  for (const node of nodes) {
    if (node.kind === "decl") {
      const fallback = node.value.includes("color-mix(") ? fallbackValue(node.value, theme) : null;
      if (fallback === null) out.push(node);
      else out.push({ ...node, value: fallback }, atRule("supports", "(color: color-mix(in lab, red, red))", [node]));
    } else if (node.kind === "rule") out.push({ ...node, nodes: addColorFallbacks(node.nodes, theme) });
    else if (node.kind === "at") {
      out.push(
        node.name === "supports" && node.params.includes("color-mix") ? node : { ...node, nodes: addColorFallbacks(node.nodes, theme) },
      );
    } else out.push(node);
  }
  return out;
}

/** The fallback for a whole value, or null when no color-mix in it needs one. */
export function fallbackValue(value: string, theme: Theme): string | null {
  let needed = false;
  const result = mapColorMixes(value, (inner) => {
    const fallback = fallbackMix(inner, theme);
    if (fallback.needed) needed = true;
    return fallback.value;
  });
  return needed ? result : null;
}

/** Replaces each top-level `color-mix(...)` in a value. */
function mapColorMixes(value: string, replace: (inner: string) => string): string {
  let out = "";
  let index = 0;
  for (;;) {
    const start = value.indexOf("color-mix(", index);
    if (start === -1) return out + value.slice(index);
    const open = start + "color-mix".length;
    const close = matchParen(value, open);
    out += value.slice(index, start) + replace(value.slice(open + 1, close));
    index = close + 1;
  }
}

function matchParen(value: string, open: number): number {
  let depth = 0;
  for (let index = open; index < value.length; index++) {
    if (value[index] === "(") depth++;
    else if (value[index] === ")" && --depth === 0) return index;
  }
  return value.length - 1;
}

function fallbackMix(inner: string, theme: Theme): { value: string; needed: boolean } {
  // Without an interpolation method (`color-mix(red 50%, blue)`) there is no safe fallback.
  if (!/^\s*in\s/i.test(inner)) return { value: `color-mix(${inner})`, needed: false };
  let unresolvable = false;
  // currentcolor can't be mixed ahead of time: fall back to the plain colour.
  let current = /(^|[\s,(])currentcolor\b/i.test(inner);
  let needed = current;

  const inlined = inner.replace(/var\(\s*(--[\w\\.-]+)[^()]*(?:\([^()]*\)[^()]*)*\)/g, (match, name: string) => {
    needed = true;
    const seen = new Set<string>();
    let value: string | undefined = match;
    let variable: string | undefined = name;
    while (variable) {
      if (seen.has(variable)) {
        unresolvable = true;
        return match;
      }
      seen.add(variable);
      value = theme.get(variable);
      if (value === undefined) {
        unresolvable = true;
        return match;
      }
      if (value.toLowerCase() === "currentcolor") {
        current = true;
        return match;
      }
      variable = value.match(/^var\(\s*(--[\w\\.-]+)\s*\)$/)?.[1];
    }
    return value;
  });

  if (!needed) return { value: `color-mix(${inner})`, needed: false };
  const args = segment(inlined, ",");
  if (unresolvable || current) {
    // No way to mix it: use the colour being mixed, as it is.
    const first = segment((args[1] ?? "").trim(), " ")[0] ?? "";
    return { value: fallbackValue(first, theme) ?? srgb(first, theme), needed: true };
  }
  args[0] = args[0].replace(/\b(oklab|oklch|lab|lch)\b/, "srgb");
  return { value: `color-mix(${args.map((arg) => srgb(arg, theme)).join(",")})`, needed: true };
}

/** Nested mixes switch to sRGB too. */
function srgb(value: string, theme: Theme): string {
  return mapColorMixes(value, (inner) => {
    const mixed = fallbackMix(inner, theme);
    if (mixed.needed) return mixed.value;
    const args = segment(inner, ",");
    args[0] = args[0].replace(/\b(oklab|oklch|lab|lch)\b/, "srgb");
    return `color-mix(${args.join(",")})`;
  });
}

const KEYWORDS = new Set(["inset", "inherit", "initial", "revert", "unset"]);
const LENGTH_FUNCTIONS = new Set(["calc", "clamp", "max", "min", "--spacing"]);
const COLOR_FUNCTIONS = new Set([
  "color",
  "color-mix",
  "contrast-color",
  "device-cmyk",
  "hsl",
  "hsla",
  "hwb",
  "lab",
  "lch",
  "light-dark",
  "oklab",
  "oklch",
  "rgb",
  "rgba",
  "--alpha",
]);
const LENGTH = /^-?(\d+|\.\d+)(.*?)$/;

/**
 * Finds the colour in each shadow of a list and passes it through `replace`,
 * so `shadow-red-500` can recolour an arbitrary shadow.
 */
export function replaceShadowColors(input: string, replace: (color: string) => string): string {
  return segment(input, ",")
    .map((raw) => {
      const shadow = raw.trim();
      const tokens = segment(shadow, " ").filter(Boolean);
      let lengths = 0;
      const unknowns: number[] = [];
      for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index];
        const fn = token.match(/^([\w-]+)\(/)?.[1]?.toLowerCase();
        if (fn) {
          if (COLOR_FUNCTIONS.has(fn)) return swap(tokens, index, replace);
          if (LENGTH_FUNCTIONS.has(fn)) lengths++;
          else unknowns.push(index);
          continue;
        }
        if (KEYWORDS.has(token.toLowerCase())) continue;
        if (LENGTH.test(token.toLowerCase())) {
          lengths++;
          continue;
        }
        if (token[0] === "#" || isNamedColor(token)) return swap(tokens, index, replace);
        unknowns.push(index);
      }
      if (lengths < 2) return shadow;
      if (unknowns.length === 0) return `${shadow} ${replace("currentcolor")}`;
      if (unknowns.length === 1) return swap(tokens, unknowns[0], replace);
      return shadow;
    })
    .join(", ");
}

function swap(tokens: string[], index: number, replace: (color: string) => string): string {
  return tokens.map((token, i) => (i === index ? replace(token) : token)).join(" ");
}
