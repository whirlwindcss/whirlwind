import { decodeArbitrary, segment } from "./candidate";
import { escapeClass } from "./css";
import { callFunctions } from "./functions";
import type { Theme } from "./theme";
import { isPositiveInteger } from "./utilities/infer-type";
import { compareBreakpoints } from "./vendor/compare-breakpoints";

/**
 * A variant moves a utility somewhere else: into a :hover selector, inside a
 * media query, onto a parent's state. `selector` is a template where `&` is
 * the element; `wrap` lists at-rule preludes, outermost first.
 */
export type VariantResult = {
  selector?: string | string[];
  wrap?: string[];
  /** ::before and ::after need `content` to render. */
  content?: boolean;
  /** A selector starting with a combinator, like `[>img]`. */
  relative?: boolean;
  /** Separate rules, each with its own selector and wrappers (`not-hover`). */
  branches?: VariantResult[];
  /** Goes ahead of a pseudo-element, which nothing but a state like `:hover` may follow. */
  ahead?: boolean;
  /** What `not-` gives, when negating the selector would not do. */
  not?: VariantResult;
};
type Static = VariantResult;
type Functional = (value: string, modifier: string | null, theme: Theme, isArbitrary: boolean) => VariantResult | null;

/** A variant broken into the parts Tailwind sorts by. */
export type Parsed = {
  kind: "static" | "functional" | "compound" | "arbitrary";
  raw: string;
  root: string;
  value?: string;
  modifier?: string;
  inner?: string;
};

const COMPOUNDS = ["group", "peer", "not", "has", "in"] as const;

export type Target = { selectors: string[]; wrap: string[]; content?: boolean };

export class Variants {
  private readonly statics = new Map<string, Static>();
  private readonly functionals = new Map<string, Functional>();
  /** Registration order, used to sort output the way Tailwind does. */
  readonly order = new Map<string, number>();

  /** Variants that share a sort position compare by value instead (breakpoints by width). */
  private readonly groupCompare = new Map<number, (a: Parsed, z: Parsed) => number>();

  /** Gives `names` one shared sort position, ordered within it by `compare`. */
  group(names: string[], compare: (a: Parsed, z: Parsed) => number): void {
    const rank = this.order.get(names[0]);
    if (rank === undefined) return;
    for (const name of names) this.order.set(name, rank);
    this.groupCompare.set(rank, compare);
  }

  isStatic(name: string): boolean {
    return this.statics.has(name);
  }

  /** The structure of a raw variant, for sorting. */
  parse(raw: string): Parsed {
    if (raw.startsWith("[") && raw.endsWith("]")) {
      // Arbitrary variants sort by their decoded selector, before combinators are spaced, as in Tailwind.
      const inner = decodeArbitrary(raw.slice(1, -1));
      const selector = inner.startsWith("@") || /^[>+~]/.test(inner) || inner.includes("&") ? inner : `&:is(${inner})`;
      return { kind: "arbitrary", raw, root: "", value: selector };
    }
    if (this.statics.has(raw)) return { kind: "static", raw, root: raw };
    for (const kind of COMPOUNDS) {
      if (!raw.startsWith(`${kind}-`)) continue;
      const [inner, modifier] = segment(raw.slice(kind.length + 1), "/");
      return { kind: "compound", raw, root: kind, inner, modifier };
    }
    if (raw.startsWith("@")) {
      const root = raw.startsWith("@max-") ? "@max" : raw.startsWith("@min-") ? "@min" : "@";
      const [value, modifier] = segment(raw.slice(root === "@" ? 1 : root.length + 1), "/");
      return { kind: "functional", raw, root, value, modifier };
    }
    for (let i = raw.lastIndexOf("-"); i > 0; i = raw.lastIndexOf("-", i - 1)) {
      const root = raw.slice(0, i);
      if (!this.functionals.has(root)) continue;
      const [value, modifier] = segment(raw.slice(i + 1), "/");
      return { kind: "functional", raw, root, value, modifier };
    }
    return { kind: "static", raw, root: raw };
  }

  /** Tailwind's variant order: registration order, then inner variant, group value, root, value. */
  compare(a: Parsed, z: Parsed): number {
    if (a.raw === z.raw) return 0;
    if (a.kind === "arbitrary" || z.kind === "arbitrary") {
      if (a.kind === "arbitrary" && z.kind === "arbitrary") return a.value! < z.value! ? -1 : 1;
      return a.kind === "arbitrary" ? 1 : -1;
    }
    const aOrder = this.rankOf(a.root);
    const zOrder = this.rankOf(z.root);
    if (aOrder !== zOrder) return aOrder - zOrder;
    if (a.kind === "compound" && z.kind === "compound") {
      const inner = this.compare(this.parse(a.inner!), this.parse(z.inner!));
      if (inner !== 0) return inner;
      if (a.modifier && z.modifier) return a.modifier < z.modifier ? -1 : 1;
      return a.modifier ? 1 : z.modifier ? -1 : 0;
    }
    const groupCompare = this.groupCompare.get(aOrder);
    if (groupCompare) return groupCompare(a, z);
    if (a.root !== z.root) return a.root < z.root ? -1 : 1;
    if (a.value === undefined) return -1;
    if (z.value === undefined) return 1;
    const aArbitrary = a.value.startsWith("[");
    const zArbitrary = z.value.startsWith("[");
    if (aArbitrary !== zArbitrary) return aArbitrary ? 1 : -1;
    return a.value < z.value ? -1 : 1;
  }

  private rankOf(root: string): number {
    if (root === "@min") return this.order.get("@") ?? this.order.size;
    return this.order.get(root) ?? this.order.size;
  }

  /** Holds a place in the sort order for a compound variant like group-*. */
  reserve(name: string): void {
    this.order.set(name, this.order.size);
  }

  static(name: string, variant: Static): void {
    this.statics.set(name, variant);
    this.order.set(name, this.order.size);
  }

  /** A variant from the stylesheet. One that replaces a built-in keeps its place in the order. */
  custom(name: string, variant: VariantResult): void {
    this.statics.set(name, variant);
    if (!this.order.has(name)) this.order.set(name, this.order.size);
  }

  functional(name: string, variant: Functional): void {
    this.functionals.set(name, variant);
    this.order.set(name, this.order.size);
  }

  /** Order key for a raw variant like `md`, `group-hover` or `data-[open]`. */
  rank(raw: string): number {
    if (this.order.has(raw)) return this.order.get(raw)!;
    if (raw.startsWith("@max-")) return this.order.get("@max") ?? this.order.size;
    if (raw.startsWith("@")) return this.order.get("@") ?? this.order.size;
    for (const [name, rank] of this.order) if (raw.startsWith(`${name}-`)) return rank;
    return this.order.size;
  }

  /** The variant's effect, or null when it is not a variant we know. */
  resolve(raw: string, theme: Theme): VariantResult | null {
    // [&_p]: or [@media(print)]:
    if (raw.startsWith("[") && raw.endsWith("]")) {
      const inner = formatSelector(decodeArbitrary(raw.slice(1, -1)));
      if (inner.startsWith("@")) return { wrap: [inner.slice(1).replace(/^([\w-]+)\s*/, "$1 ")] };
      if (/^[>+~]/.test(inner)) return { selector: `& ${inner}`, relative: true };
      return { selector: inner.includes("&") ? inner : `&:is(${inner})` };
    }
    const hit = this.statics.get(raw);
    if (hit) return hit;
    if (raw.startsWith("@")) return containerQuery(raw.slice(1), theme);

    // group-hover, peer-focus, group-hover/name, not-first, has-checked, in-focus
    for (const kind of COMPOUNDS) {
      if (!raw.startsWith(`${kind}-`)) continue;
      const [rest, name] = segment(raw.slice(kind.length + 1), "/");
      if (name && (kind === "not" || kind === "has" || kind === "in")) return null;
      const inner = this.resolve(rest, theme);
      if (!inner || inner.content) return null;
      if (kind === "not" && inner.not) return inner.not;
      if (inner.branches && kind !== "not") {
        const branches = inner.branches.map((branch) => compound(kind, branch, name));
        return branches.every((branch) => branch !== null) ? { branches } : null;
      }
      return compound(kind, inner, name);
    }

    // data-[state=open], aria-checked, nth-3, supports-[display:grid], min-[600px]
    // The longest name first, so `nth-last-3` is not `nth` with the value `last-3`.
    for (let index = raw.lastIndexOf("-"); index > 0; index = raw.lastIndexOf("-", index - 1)) {
      const functional = this.functionals.get(raw.slice(0, index));
      if (!functional) continue;
      const [valueRaw, modifier] = segment(raw.slice(index + 1), "/");
      const isArbitrary = valueRaw.startsWith("[");
      const value = isArbitrary ? decodeArbitrary(valueRaw.slice(1, -1)) : valueRaw;
      const result = functional(value, modifier ?? null, theme, isArbitrary);
      if (result) return result;
    }
    return null;
  }
}

/** `nth-3` or `nth-[2n+1]`. Without brackets only a whole number counts, as in Tailwind. */
const counting =
  (pseudo: string): Functional =>
  (value, modifier, _theme, isArbitrary) =>
    modifier === null && (isArbitrary ? value.trim() !== "" : isPositiveInteger(value)) ? { selector: `&:${pseudo}(${value})` } : null;

/** `group-`, `peer-`, `not-`, `has-` or `in-` in front of a variant with one selector. */
function compound(kind: (typeof COMPOUNDS)[number], inner: VariantResult, name: string | undefined): VariantResult | null {
  if (!inner.selector) {
    if (kind === "not" && inner.wrap?.length === 1) return { wrap: [negateQuery(inner.wrap[0])] };
    return null;
  }
  const list = Array.isArray(inner.selector) ? inner.selector : [inner.selector];
  const marker = `:where(.${escapeClass(name ? `${kind}/${name}` : kind)})`;
  switch (kind) {
    case "group":
    case "peer": {
      let selector = list.map((s) => s.replaceAll("&", marker)).join(", ");
      if (list.length > 1) selector = `:is(${selector})`;
      return { selector: `:is(${selector}${kind === "peer" ? " ~" : ""} &)`, wrap: inner.wrap };
    }
    case "not": {
      if (list.some((s) => s.includes("::")) || (inner.wrap?.length ?? 0) > 1) return null;
      const negated = { selector: `&:not(${list.map((s) => s.replaceAll("&", "*")).join(", ")})` };
      // `not-hover` is "not hovered, or hover isn't supported": two rules.
      return inner.wrap?.length ? { branches: [negated, { wrap: [negateQuery(inner.wrap[0])] }] } : negated;
    }
    case "has":
      if (inner.relative) return { selector: `&:has( ${list[0].slice(2)})`, wrap: inner.wrap };
      return { selector: `&:has(${list.map((s) => s.replaceAll("&", "*")).join(", ")})`, wrap: inner.wrap };
    case "in":
      return { selector: `:where(${list.map((s) => s.replaceAll("&", "*")).join(", ")}) &`, wrap: inner.wrap };
  }
}

/** `state=open` becomes `state="open"`, as attribute selectors are written. */
function quoteAttribute(value: string): string {
  const match = value.match(/^([\w-]+)([~|^$*]?=)(.+?)(\s+[iIsS])?$/);
  if (!match) return value;
  const [, name, operator, raw, flag = ""] = match;
  const quoted = /^(["']).*\1$/.test(raw) ? raw : `"${raw}"`;
  return `${name}${operator}${quoted}${flag}`;
}

function negateQuery(query: string): string {
  return query.startsWith("media ") ? `media not ${query.slice(6)}` : query.replace(/^supports /, "supports not ");
}

/** Applies variants (as written, outermost first) to a class selector. One target per rule to print. */
export function applyVariants(target: Target, raws: string[], variants: Variants, theme: Theme): Target[] | null {
  let targets = [target];
  // Tailwind v4 order: variants apply left to right, `a:b:` wraps `a` first.
  for (const raw of raws) {
    const result = variants.resolve(raw, theme);
    if (!result) return null;
    const branches = result.branches ?? [result];
    targets = targets.flatMap((current) =>
      branches.map((branch) => applyOne(current, { ...branch, wrap: branch.wrap?.map((prelude) => callFunctions(prelude, theme, true)) })),
    );
  }
  return targets.map((t) => ({ ...t, selectors: t.selectors.map(tidySelector) }));
}

/** A pseudo-element ending a selector, with any states after it. */
const PSEUDO_ELEMENT = /::[\w-]+(?:\([^()]*\))?(?::[\w-]+(?:\([^()]*\))?)*$/;

function applyOne(target: Target, result: VariantResult): Target {
  let { selectors, wrap, content } = target;
  if (result.selector) {
    const templates = Array.isArray(result.selector) ? result.selector : [result.selector];
    selectors = templates.flatMap((template) =>
      selectors.map((selector) => {
        const tail = result.ahead ? (PSEUDO_ELEMENT.exec(selector)?.[0] ?? "") : "";
        return template.replaceAll("&", selector.slice(0, selector.length - tail.length)) + tail;
      }),
    );
  }
  if (result.wrap) wrap = [...wrap, ...result.wrap];
  if (result.content) content = true;
  return { selectors, wrap, content };
}

/** `@md`, `@max-lg`, `@min-[400px]`, `@md/sidebar`: container queries. */
function containerQuery(raw: string, theme: Theme): VariantResult | null {
  const [value, name] = segment(raw, "/");
  let operator = ">=";
  let key = value;
  if (key.startsWith("max-")) {
    operator = "<";
    key = key.slice(4);
  } else if (key.startsWith("min-")) key = key.slice(4);
  const size = key.startsWith("[") && key.endsWith("]") ? decodeArbitrary(key.slice(1, -1)) : theme.get(`--container-${key}`);
  if (!size) return null;
  return { wrap: [`container ${name ? `${name} ` : ""}(width ${operator} ${size})`] };
}

/** `*:hover` is just `:hover`; Tailwind drops the redundant universal selector. */
function tidySelector(selector: string): string {
  return selector.replace(/(^|[\s(,>+~])\*(?=:)/g, "$1");
}

/** Spaces around combinators, as a selector would be written by hand: `&>svg` reads `& > svg`. */
function formatSelector(selector: string): string {
  let out = "";
  let bracket = 0;
  for (let index = 0; index < selector.length; index++) {
    const char = selector[index];
    if (char === "[") bracket++;
    else if (char === "]") bracket--;
    if (bracket === 0 && (char === ">" || char === "~" || (char === "+" && !/nth-[\w-]*\([^)]*$/.test(out)))) {
      out = `${out.trimEnd()} ${char} `;
      while (selector[index + 1] === " ") index++;
      continue;
    }
    out += char;
  }
  return out.trim();
}

/** `dark` replaces the default dark variant, which only knows the system setting. */
export function createVariants(theme: Theme, dark: VariantResult | null = null): Variants {
  const v = new Variants();
  const sel = (selector: string | string[]): Static => ({ selector });

  v.static("*", sel(":is(& > *)"));
  v.static("**", sel(":is(& *)"));
  v.reserve("not");
  v.reserve("group");
  v.reserve("peer");

  // Pseudo-elements
  v.static("first-letter", sel("&::first-letter"));
  v.static("first-line", sel("&::first-line"));
  v.static("marker", sel(["& *::marker", "&::marker", "& *::-webkit-details-marker", "&::-webkit-details-marker"]));
  v.static("selection", sel(["& *::selection", "&::selection"]));
  v.static("file", sel("&::file-selector-button"));
  v.static("placeholder", sel("&::placeholder"));
  v.static("backdrop", sel("&::backdrop"));
  v.static("details-content", sel("&::details-content"));
  v.static("before", { selector: "&::before", content: true });
  v.static("after", { selector: "&::after", content: true });

  // Structural and state
  const pseudo: Array<[string, string]> = [
    ["first", "&:first-child"],
    ["last", "&:last-child"],
    ["only", "&:only-child"],
    ["odd", "&:nth-child(odd)"],
    ["even", "&:nth-child(even)"],
    ["first-of-type", "&:first-of-type"],
    ["last-of-type", "&:last-of-type"],
    ["only-of-type", "&:only-of-type"],
    ["visited", "&:visited"],
    ["target", "&:target"],
    ["open", "&:is([open], :popover-open, :open)"],
    ["default", "&:default"],
    ["checked", "&:checked"],
    ["indeterminate", "&:indeterminate"],
    ["placeholder-shown", "&:placeholder-shown"],
    ["autofill", "&:autofill"],
    ["optional", "&:optional"],
    ["required", "&:required"],
    ["valid", "&:valid"],
    ["invalid", "&:invalid"],
    ["user-valid", "&:user-valid"],
    ["user-invalid", "&:user-invalid"],
    ["in-range", "&:in-range"],
    ["out-of-range", "&:out-of-range"],
    ["read-only", "&:read-only"],
    ["empty", "&:empty"],
    ["focus-within", "&:focus-within"],
  ];
  for (const [name, selector] of pseudo) v.static(name, sel(selector));
  v.static("hover", { selector: "&:hover", wrap: ["media (hover: hover)"] });
  v.static("focus", sel("&:focus"));
  v.static("focus-visible", sel("&:focus-visible"));
  v.static("active", sel("&:active"));
  v.static("enabled", sel("&:enabled"));
  v.static("disabled", sel("&:disabled"));
  v.static("inert", sel("&:is([inert], [inert] *)"));
  v.reserve("in");
  v.reserve("has");

  v.functional("aria", (value) =>
    value.includes("=") ? sel(`&[aria-${quoteAttribute(value)}]`) : value ? sel(`&[aria-${value}="true"]`) : null,
  );
  v.functional("data", (value) => (value ? sel(`&[data-${quoteAttribute(value)}]`) : null));
  v.functional("nth", counting("nth-child"));
  v.functional("nth-last", counting("nth-last-child"));
  v.functional("nth-of-type", counting("nth-of-type"));
  v.functional("nth-last-of-type", counting("nth-last-of-type"));
  v.functional("supports", (value) =>
    value.includes(":") || value.includes("(") ? { wrap: [`supports (${value})`] } : { wrap: [`supports (${value}: var(--tw))`] },
  );

  v.static("motion-safe", { wrap: ["media (prefers-reduced-motion: no-preference)"] });
  v.static("motion-reduce", { wrap: ["media (prefers-reduced-motion: reduce)"] });
  v.static("contrast-more", { wrap: ["media (prefers-contrast: more)"] });
  v.static("contrast-less", { wrap: ["media (prefers-contrast: less)"] });

  // Breakpoints come from the theme, smallest first, then max-* in reverse.
  const breakpoints = [...theme.values]
    .filter(([name]) => name.startsWith("--breakpoint-"))
    .map(([name, value]) => [name.slice("--breakpoint-".length), value] as const);
  /** Anything in brackets counts, such as `calc(48rem-1px)`, except a variable, which `@media` cannot read. */
  const breakpoint = (value: string, modifier: string | null, isArbitrary: boolean): string | null => {
    if (isArbitrary) {
      if (value.trim() === "" || value.includes("var(")) return null;
      // A name after a slash means nothing here. Plain sizes have always let one through.
      return modifier === null || /^\d/.test(callFunctions(value, theme, true)) ? value : null;
    }
    return theme.get(`--breakpoint-${value}`) ?? (/^\d/.test(value) ? value : null);
  };
  v.functional("max", (value, modifier, _theme, isArbitrary) => {
    const bp = breakpoint(value, modifier, isArbitrary);
    return bp ? { wrap: [`media (width < ${bp})`] } : null;
  });
  for (const [name, value] of breakpoints) v.static(name, { wrap: [`media (width >= ${value})`] });
  v.functional("min", (value, modifier, _theme, isArbitrary) => {
    const bp = breakpoint(value, modifier, isArbitrary);
    return bp ? { wrap: [`media (width >= ${bp})`] } : null;
  });

  // Breakpoints sort by width: max-* largest first, then sm…2xl and min-* smallest first.
  const width =
    (namespace: string) =>
    (p: Parsed): string | null => {
      if (p.kind === "static") return theme.get(`${namespace}-${p.raw}`) ?? null;
      if (!p.value) return null;
      if (p.value.startsWith("[")) return decodeArbitrary(p.value.slice(1, -1));
      return theme.get(`${namespace}-${p.value}`) ?? null;
    };
  const byWidth = (namespace: string, direction: "asc" | "desc") => (a: Parsed, z: Parsed) => {
    const aw = width(namespace)(a);
    const zw = width(namespace)(z);
    if (aw === null) return direction === "asc" ? -1 : 1;
    if (zw === null) return direction === "asc" ? 1 : -1;
    return compareBreakpoints(aw, zw, direction);
  };
  v.group(["max"], byWidth("--breakpoint", "desc"));
  v.group([...breakpoints.map(([name]) => name), "min"], byWidth("--breakpoint", "asc"));

  // Container queries resolve on demand: @md, @max-md, @min-[400px], @md/name.
  v.reserve("@max");
  v.reserve("@");
  v.group(["@max"], byWidth("--container", "desc"));
  v.group(["@"], byWidth("--container", "asc"));

  v.static("portrait", { wrap: ["media (orientation: portrait)"] });
  v.static("landscape", { wrap: ["media (orientation: landscape)"] });
  v.static("ltr", sel('&:where(:dir(ltr), [dir="ltr"], [dir="ltr"] *)'));
  v.static("rtl", sel('&:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)'));
  v.static("dark", dark ?? { wrap: ["media (prefers-color-scheme: dark)"] });
  v.static("starting", { wrap: ["starting-style"] });
  v.static("print", { wrap: ["media print"] });
  v.static("forced-colors", { wrap: ["media (forced-colors: active)"] });
  v.static("inverted-colors", { wrap: ["media (inverted-colors: inverted)"] });
  v.static("pointer-none", { wrap: ["media (pointer: none)"] });
  v.static("pointer-coarse", { wrap: ["media (pointer: coarse)"] });
  v.static("pointer-fine", { wrap: ["media (pointer: fine)"] });
  v.static("any-pointer-none", { wrap: ["media (any-pointer: none)"] });
  v.static("any-pointer-coarse", { wrap: ["media (any-pointer: coarse)"] });
  v.static("any-pointer-fine", { wrap: ["media (any-pointer: fine)"] });
  v.static("noscript", { wrap: ["media (scripting: none)"] });

  return v;
}
