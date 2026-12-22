import { addWhitespaceAroundMathOperators } from "./vendor/math-operators";
/**
 * Turns a class name into its parts.
 *
 *   md:hover:-mt-2!     variants [md, hover], root "mt", value "2", negative, important
 *   bg-red-500/50       root "bg", value "red-500", modifier "50"
 *   w-[calc(100%-2rem)] root "w", arbitrary value "calc(100% - 2rem)"
 *   [mask-type:alpha]   arbitrary property
 */

export type Value =
  { kind: "named"; value: string; fraction: string | null } | { kind: "arbitrary"; value: string; dataType: string | null };

export type Modifier = { kind: "named" | "arbitrary"; value: string };

export type Candidate =
  | { kind: "static"; raw: string; root: string; variants: string[]; important: boolean }
  | {
      kind: "functional";
      raw: string;
      root: string;
      value: Value | null;
      modifier: Modifier | null;
      negative: boolean;
      variants: string[];
      important: boolean;
    }
  | { kind: "arbitrary"; raw: string; property: string; value: string; variants: string[]; important: boolean };

export type Registry = {
  hasStatic(name: string): boolean;
  hasFunctional(root: string): boolean;
};

/** Splits on `separator` at the top level, never inside [] or (). */
export function segment(input: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (char === "\\") {
      index++;
      continue;
    }
    if (char === "[" || char === "(") depth++;
    else if (char === "]" || char === ")") depth--;
    else if (char === separator && depth === 0) {
      parts.push(input.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(input.slice(start));
  return parts;
}

/** `_` means a space inside brackets; `\_` keeps a real underscore. */
export function decodeArbitrary(raw: string): string {
  let out = "";
  for (let index = 0; index < raw.length; index++) {
    const char = raw[index];
    if (char === "\\" && raw[index + 1] === "_") {
      out += "_";
      index++;
    } else if (char === "_") out += " ";
    else out += char;
  }
  return addWhitespaceAroundMathOperators(out);
}

function parseValue(raw: string): Value | null {
  if (raw.startsWith("[") && raw.endsWith("]")) {
    const inner = raw.slice(1, -1);
    if (inner.length === 0) return null;
    // `[length:2px]` carries a type hint.
    const typed = inner.match(/^([a-z-]+):(.+)$/);
    if (typed && !inner.startsWith("url(") && !inner.includes("(")) {
      return { kind: "arbitrary", dataType: typed[1], value: decodeArbitrary(typed[2]) };
    }
    if (
      typed &&
      /^(length|color|number|percentage|url|image|family-name|position|size|line-width|absolute-size|relative-size|bg-size|vector|integer|ratio)$/.test(
        typed[1],
      )
    ) {
      return { kind: "arbitrary", dataType: typed[1], value: decodeArbitrary(typed[2]) };
    }
    return { kind: "arbitrary", dataType: null, value: decodeArbitrary(inner) };
  }
  if (raw.startsWith("(") && raw.endsWith(")")) {
    // `bg-(--brand)` is shorthand for `bg-[var(--brand)]`.
    const inner = raw.slice(1, -1);
    const typed = inner.match(/^([a-z-]+):(--.+)$/);
    if (typed) return { kind: "arbitrary", dataType: typed[1], value: `var(${typed[2]})` };
    if (!inner.startsWith("--")) return null;
    return { kind: "arbitrary", dataType: null, value: `var(${inner})` };
  }
  if (!/^[a-zA-Z0-9_.%-]+$/.test(raw)) return null;
  return { kind: "named", value: raw, fraction: null };
}

function parseModifier(raw: string): Modifier | null {
  if (raw.startsWith("[") && raw.endsWith("]")) return { kind: "arbitrary", value: decodeArbitrary(raw.slice(1, -1)) };
  if (raw.startsWith("(") && raw.endsWith(")")) return { kind: "arbitrary", value: `var(${raw.slice(1, -1)})` };
  if (!/^[a-zA-Z0-9_.%-]+$/.test(raw)) return null;
  return { kind: "named", value: raw };
}

/** Every way the base of a class could split into root and value, longest root first. */
function* rootSplits(base: string): Generator<[string, string | null]> {
  yield [base, null];
  for (let index = base.length - 1; index > 0; index--) {
    if (base[index] !== "-") continue;
    // A dash inside [] or () is part of the value, not a split point.
    const before = base.slice(0, index);
    if ((before.match(/[[(]/g) ?? []).length !== (before.match(/[\])]/g) ?? []).length) continue;
    yield [before, base.slice(index + 1)];
  }
}

export function parseCandidate(raw: string, registry: Registry): Candidate | null {
  const parts = segment(raw, ":");
  let base = parts.pop() ?? "";
  const variants = parts;
  if (variants.some((variant) => variant.length === 0) || base.length === 0) return null;

  let important = false;
  if (base.endsWith("!")) {
    important = true;
    base = base.slice(0, -1);
  } else if (base.startsWith("!")) {
    important = true;
    base = base.slice(1);
  }

  // [property:value]
  if (base.startsWith("[") && base.endsWith("]")) {
    const inner = base.slice(1, -1);
    const colon = inner.indexOf(":");
    if (colon <= 0) return null;
    const property = inner.slice(0, colon);
    if (!/^(--[\w-]+|[a-z-]+)$/.test(property)) return null;
    return { kind: "arbitrary", raw, property, value: decodeArbitrary(inner.slice(colon + 1)), variants, important };
  }

  if (registry.hasStatic(base)) return { kind: "static", raw, root: base, variants, important };

  let negative = false;
  if (base.startsWith("-") && !base.startsWith("--")) {
    negative = true;
    base = base.slice(1);
    if (registry.hasStatic(`-${base}`)) return { kind: "static", raw, root: `-${base}`, variants, important };
  }

  // Split a trailing `/modifier` off, outside brackets.
  const slash = segment(base, "/");
  if (slash.length > 2) return null;
  const [main, modifierRaw] = slash;

  for (const [positive, valueRaw] of rootSplits(main)) {
    // `@utility -m-*` has a name of its own.
    const isOwn = negative && registry.hasFunctional(`-${positive}`);
    const root = isOwn ? `-${positive}` : positive;
    if (!registry.hasFunctional(root)) continue;
    let value: Value | null = null;
    if (valueRaw !== null) {
      value = parseValue(valueRaw);
      if (!value) continue;
    }
    let modifier: Modifier | null = null;
    if (modifierRaw !== undefined) {
      modifier = parseModifier(modifierRaw);
      if (!modifier) continue;
      // `w-1/2`: a named value and a named modifier may be a fraction.
      if (value?.kind === "named" && modifier.kind === "named") value.fraction = `${value.value}/${modifier.value}`;
    }
    return { kind: "functional", raw, root, value, modifier, negative: negative && !isOwn, variants, important };
  }
  return null;
}
