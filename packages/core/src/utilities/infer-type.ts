import { segment } from "../candidate";
import { isColor } from "../vendor/is-color";
import { hasMathFn } from "../vendor/math-operators";

/**
 * Tailwind's `inferDataType` (MIT, Copyright (c) Tailwind Labs, Inc.): given an
 * untyped arbitrary value, decide what it is by CSS syntax rules. The first
 * matching type in `types` wins, and `var(...)` is never guessed, so it falls
 * through to the utility's default (usually a colour).
 */

export type DataType =
  | "color"
  | "length"
  | "percentage"
  | "number"
  | "url"
  | "position"
  | "bg-size"
  | "image"
  | "angle"
  | "family-name"
  | "generic-name"
  | "integer"
  | "ratio"
  | "line-width"
  | "absolute-size"
  | "relative-size"
  | "vector";

const NUMBER = String.raw`[+-]?\d*\.?\d+(?:[eE][+-]?\d+)?`;
const LENGTH_UNITS =
  "cm|mm|Q|in|pc|pt|px|em|ex|ch|cap|ic|rem|rex|rch|rcap|ric|lh|rlh|vw|vh|vmin|vmax|vb|vi|svw|svh|svi|svb|svmin|svmax|lvw|lvh|lvi|lvb|lvmin|lvmax|dvw|dvh|dvi|dvb|dvmin|dvmax|cqw|cqh|cqi|cqb|cqmin|cqmax";
const IS_NUMBER = new RegExp(`^${NUMBER}$`);
const IS_PERCENTAGE = new RegExp(`^${NUMBER}%$`);
const IS_LENGTH = new RegExp(`^${NUMBER}(${LENGTH_UNITS})$`);
const IS_ANGLE = new RegExp(`^${NUMBER}(deg|rad|grad|turn)$`);
const IS_RATIO = new RegExp(`^${NUMBER}\\s*/\\s*${NUMBER}$`);
const IS_URL = /^url\(.*\)$/;
const IS_IMAGE_FN = /^(?:element|image|cross-fade|image-set)\(/;
const IS_GRADIENT_FN = /^(repeating-)?(conic|linear|radial)-gradient\(/;
const EDGES = new Set(["center", "top", "right", "bottom", "left"]);
const GENERIC_NAMES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "math",
  "emoji",
  "fangsong",
]);

const ABSOLUTE_SIZE = /^(?:x{1,3}-large|x{1,2}-small|large|medium|small)$/;
const IS_VECTOR = new RegExp(`^${NUMBER} +${NUMBER} +${NUMBER}$`);

const isNumber = (value: string) => IS_NUMBER.test(value) || hasMathFn(value);
const isPercentage = (value: string) => IS_PERCENTAGE.test(value) || hasMathFn(value);
const isLength = (value: string) => IS_LENGTH.test(value) || /^--spacing\(/i.test(value) || hasMathFn(value);
const isUrl = (value: string) => IS_URL.test(value);

function isImage(value: string): boolean {
  let count = 0;
  for (const part of segment(value, ",")) {
    if (part.startsWith("var(")) continue;
    if (!isUrl(part) && !IS_GRADIENT_FN.test(part) && !IS_IMAGE_FN.test(part)) return false;
    count++;
  }
  return count > 0;
}

function isPosition(value: string): boolean {
  let count = 0;
  for (const part of segment(value, " ")) {
    if (part.startsWith("var(")) continue;
    if (!EDGES.has(part) && !isLength(part) && !isPercentage(part)) return false;
    count++;
  }
  return count > 0;
}

function isSize(value: string): boolean {
  let count = 0;
  for (const size of segment(value, ",")) {
    if (size === "cover" || size === "contain") {
      count++;
      continue;
    }
    const values = segment(size, " ");
    if (values.length !== 1 && values.length !== 2) return false;
    if (values.every((v) => v === "auto" || isLength(v) || isPercentage(v))) count++;
  }
  return count > 0;
}

function isFamilyName(value: string): boolean {
  let count = 0;
  for (const part of segment(value, ",")) {
    const char = part.charCodeAt(0);
    if (char >= 48 && char <= 57) return false;
    if (part.startsWith("var(")) continue;
    count++;
  }
  return count > 0;
}

const checks: Record<DataType, (value: string) => boolean> = {
  color: isColor,
  length: isLength,
  percentage: isPercentage,
  number: isNumber,
  url: isUrl,
  position: isPosition,
  "bg-size": isSize,
  image: isImage,
  angle: (value) => IS_ANGLE.test(value),
  "family-name": isFamilyName,
  "generic-name": (value) => GENERIC_NAMES.has(value),
  integer: isPositiveInteger,
  "line-width": (value) => segment(value, " ").every((part) => isLength(part) || isNumber(part) || /^(?:thin|medium|thick)$/.test(part)),
  "absolute-size": (value) => ABSOLUTE_SIZE.test(value),
  "relative-size": (value) => value === "larger" || value === "smaller",
  vector: (value) => IS_VECTOR.test(value),
  ratio: (value) => IS_RATIO.test(value) || hasMathFn(value),
};

export function inferDataType(value: string, types: DataType[]): DataType | null {
  if (value.startsWith("var(")) return null;
  return types.find((type) => checks[type](value)) ?? null;
}

export const isDataType = (name: string): name is DataType => Object.hasOwn(checks, name);

/** True for a whole number written the canonical way: `5`, never `05` or `5.0`. */
export function isPositiveInteger(value: string): boolean {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 && String(num) === value;
}
