import { type Candidate, parseCandidate, segment } from "./candidate";
import { addColorFallbacks } from "./color-fallback";
import componentsCss from "./components.css" with { type: "text" };
import { atRule, type Decl, decl, escapeClass, type Node, print, referencedVars, rule } from "./css";
import { type Definitions, type Expander, expandDirectives, extractDefinitions, utilityNodes } from "./directives";
import { callFunctions, FunctionError } from "./functions";
import { expandGroup } from "./group";
import { mask, replaceRule } from "./mask";
import preflightCss from "./preflight.css" with { type: "text" };
import PROPERTY_ORDER from "./property-order";
import { extractSources } from "./sources";
import { suggest } from "./suggest";
import { extractTheme, stripComments, type Theme } from "./theme";
import defaultThemeCss from "./theme.css" with { type: "text" };
import { extractThemes, type Themes } from "./themes/index";
import { createUtilities, propertyRules, type Utilities } from "./utilities/index";
import { utilityFor } from "./utility-values";
import { applyVariants, createVariants, type Target, type Variants } from "./variants";
import { compare } from "./vendor/compare";

/** The bundled stylesheets' `--theme(--x, fallback)` calls mean `var(--x, fallback)`, which is what browsers understand. */
const plain = (css: string) => css.replaceAll("\r\n", "\n").replaceAll("--theme(", "var(");
const THEME_CSS = plain(defaultThemeCss);
const PREFLIGHT_CSS = plain(preflightCss);
const COMPONENTS_CSS = stripComments(plain(componentsCss)).trim();
const ORDER = new Map(PROPERTY_ORDER.map((property, index) => [property, index]));

const UTILITIES_MARKER = /@(?:whirlwind|tailwind)\s+utilities\s*;/;
/** An @import with its quoted or url() target, which may hold semicolons. */
const IMPORT = /@import\s+(?:url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*')[^;]*;/g;
const LAYER_STATEMENT = /@layer\s+[^{};]+;/g;
export const FRAMEWORK_IMPORT = /@import\s+["']@whirlwindcss\/core["'](?:\s+source\((?:"[^"]*"|'[^']*'|[^"')])*\))?\s*;/;
const COMPONENTS_IMPORT = /@import\s+["']@whirlwindcss\/core\/components(?:\.css)?["']\s*;/g;
/** The motion classes on their own, meant for Tailwind. Here they are built in. */
const MOTION_IMPORT = /@import\s+["']@whirlwindcss\/core\/motion\.css["'][^;]*;/g;
export const THEME_IMPORT = /@import\s+["']@whirlwindcss\/core\/theme(\.css)?["']\s*;/;

/** Whether a stylesheet is the one that brings Whirlwind in. */
export function importsWhirlwind(css: string): boolean {
  const real = mask(css, { keepStrings: true });
  return FRAMEWORK_IMPORT.test(real) || THEME_IMPORT.test(real);
}

export type Compiler = {
  /** CSS for exactly these classes, plus whatever the stylesheet already held. */
  build(candidates: Iterable<string>): string;
  /** Why a grouped class produced nothing, with a suggested fix. Empty when it is fine or not a group. */
  check(raw: string): string[];
  /** Whether this class makes any CSS. */
  knows(raw: string): boolean;
  /** The closest class that works, for a misspelt one. */
  suggest(raw: string): string | null;
  theme: Theme;
  /** The named themes this stylesheet turned on, the default first. */
  themes: Themes;
  utilities: Utilities;
  variants: Variants;
};

type Entry = {
  candidate: string;
  nodes: Node[];
  variants: string[];
  variantSort: bigint;
  propertySort: number[];
  count: number;
};

/**
 * Compiles a stylesheet. `@import "@whirlwindcss/core"` pulls in the theme,
 * preflight and utilities; `@theme { }` adds or overrides tokens; the
 * `@whirlwind utilities` marker (or Tailwind's `@tailwind utilities`) is where
 * generated classes go.
 */
export function compile(input: string): Compiler {
  const { rest: written, sources } = extractSources(input);
  const never = new Set(sources.never);
  const usesFramework = FRAMEWORK_IMPORT.test(mask(written, { keepStrings: true }));
  let css = written;
  let preflight = "";
  if (usesFramework) {
    css = replaceRule(css, FRAMEWORK_IMPORT, `${THEME_CSS}\n@whirlwind utilities;`);
    preflight = PREFLIGHT_CSS;
  }
  css = replaceRule(css, THEME_IMPORT, THEME_CSS);
  if (usesFramework) css = pullOut(css, MOTION_IMPORT).rest;
  const components = pullOut(css, COMPONENTS_IMPORT);
  const usesComponents = components.pulled !== "";
  if (usesComponents) css = `${components.rest}\n${COMPONENTS_CSS}`;
  if (/@import\s+["']@whirlwindcss\/core\/components/.test(mask(css, { keepStrings: true }))) {
    throw new Error('@whirlwindcss/core/components: nothing can follow the name. Write @import "@whirlwindcss/core/components";');
  }

  const named = extractThemes(css);
  const { theme, rest } = extractTheme(named.rest);
  const themes = named.resolve(theme);
  if (usesComponents && themes.names.length === 0) {
    throw new Error("@whirlwindcss/core/components needs a theme for its colors. Add a list, like @themes light, dark;");
  }
  // The first theme is the page's default. The others may name tokens it lacks, which then need a class too.
  const [first, ...others] = themes.all.values();
  for (const [name, value] of first?.values ?? []) theme.set(name, value);
  // They stay out of :root, since they belong to those themes alone.
  const borrowed = new Set<string>();
  for (const [name, value] of others.flatMap(({ values }) => [...values])) {
    if (theme.get(name) !== undefined) continue;
    theme.set(name, value);
    borrowed.add(name);
  }
  for (const [name, frames] of themes.keyframes) theme.keyframes.set(name, frames);
  theme.callFunctions();
  const utilities = createUtilities(theme);
  const variants = createVariants(theme, themes.darkVariant());
  const definitions = extractDefinitions(rest);
  if (usesComponents) for (const [, name] of COMPONENTS_CSS.matchAll(/^@utility ([\w-]+)/gm)) utilities.components.add(name);
  defineVariants(definitions.variants, variants, theme);
  const applied: Node[] = [];
  const expander = createExpander(theme, utilities, variants, definitions.utilities);
  const expanded = expandDirectives(definitions.rest, {
    ...expander,
    apply(classes) {
      const nodes = expander.apply(classes);
      applied.push(...nodes);
      return nodes;
    },
  });
  const userCss = callFunctions(expanded, theme);
  const own = splitUserCss(userCss);
  const ownRules = mask(userCss, { keepStrings: true });
  const cache = new Map<string, Entry[]>();
  const suggestions = new Map<string, string | null>();
  /** Looking for the closest name is slow, and nobody reads this many. */
  const MAX_SUGGESTIONS = 500;

  /** A class's rules. A group yields one entry per member, all under the group's selector. */
  function entries(raw: string): Entry[] {
    const hit = cache.get(raw);
    if (hit) return hit;
    const members = expandGroup(raw);
    let result: Entry[] = [];
    if (members === null) {
      const single = generate(raw, `.${escapeClass(raw)}`, theme, utilities, variants);
      if (single) result = [single];
    } else {
      for (const member of members) {
        const generated = generate(member, `.${escapeClass(raw)}`, theme, utilities, variants);
        if (!generated) {
          result = [];
          break;
        }
        result.push(generated);
      }
    }
    cache.set(raw, result);
    return result;
  }

  return {
    theme,
    themes,
    utilities,
    variants,
    knows: (raw) => entries(raw).length > 0,
    suggest(raw) {
      const hit = suggestions.get(raw);
      if (hit !== undefined) return hit;
      if (suggestions.size >= MAX_SUGGESTIONS) return null;
      const found = suggest(raw, utilities.names(), (candidate) => entries(candidate).length > 0);
      suggestions.set(raw, found);
      return found;
    },
    check(raw) {
      const members = expandGroup(raw);
      if (members === null || entries(raw).length > 0) return [];
      if (members.length === 0) return [`${raw}: a group needs variants and members, like hover:(underline,text-white), with no spaces`];
      const works = (candidate: string) => entries(candidate).length > 0;
      return members
        .filter((member) => !works(member))
        .map((member) => {
          const fix = this.suggest(member);
          return `${raw}: unknown class "${member}"${fix ? `, did you mean "${fix}"?` : ""}`;
        });
    },
    build(candidates) {
      const all = [...new Set([...candidates, ...sources.always])].filter((name) => !never.has(name)).flatMap(entries);
      const sorted = withVariantOrder(all, variants);
      sorted.sort(compareEntries);
      const nodes = mergeAtRules(sorted.flatMap((e) => e.nodes));
      const generated = print(nodes);

      const everything = [...nodes, ...applied];
      const used = usedVariables(everything, theme, themes, preflight + ownRules);
      // `--font-sans: var(--font-sans)` hands over to a variable set elsewhere. Written on :root it would cancel itself.
      const rootVars = [...theme.values].filter(([name, value]) => used.has(name) && !borrowed.has(name) && value !== `var(${name})`);
      const keyframes = [...theme.keyframes]
        .filter(
          ([name]) =>
            !definesKeyframes(ownRules, name) && (usesAnimation(everything, name, theme) || cssUsesAnimation(ownRules, name, theme)),
        )
        .map(([, block]) => block);
      const properties = propertyRules(usedProperties(everything), utilities);

      const scheme = themes.defaultScheme;
      const rootLines = [...(scheme ? [`  color-scheme: ${scheme};`] : []), ...rootVars.map(([n, v]) => `  ${n}: ${v};`)];
      const themeCss = (rootLines.length ? `:root, :host {\n${rootLines.join("\n")}\n}\n` : "") + themes.print(used);
      let after = properties.length ? print(properties) : "";
      if (keyframes.length) after += `${keyframes.map(formatKeyframes).join("\n")}\n`;

      if (usesFramework) {
        return [
          "/*! Whirlwind CSS | MIT License */",
          own.layers,
          "@layer theme, base, components, utilities;",
          own.imports,
          own.before,
          `@layer theme {\n${indent(themeCss)}}`,
          `@layer base {\n${indent(preflight)}}`,
          `@layer utilities {\n${indent(generated)}}`,
          own.after,
          after,
        ]
          .filter(Boolean)
          .join("\n");
      }
      const body = UTILITIES_MARKER.test(ownRules) ? replaceRule(userCss, UTILITIES_MARKER, generated) : userCss + generated;
      return `${`${themeCss}${body.trim()}\n${after}`.trim()}\n`;
    },
  };
}

/** Where a variant such as `dark:hover` puts the element. */
const placeSelf = (raw: string, variants: Variants, theme: Theme) =>
  applyVariants({ selectors: ["&"], wrap: [] }, segment(raw, ":"), variants, theme);

/** Registers `@custom-variant` rules. One may use another through `@variant`, whichever comes first. */
function defineVariants(defined: Definitions["variants"], variants: Variants, theme: Theme): void {
  const waiting = new Map(defined);
  const reading: string[] = [];
  const define = (name: string): void => {
    const read = waiting.get(name);
    if (!read) return;
    waiting.delete(name);
    reading.push(name);
    const variant = read({
      variant(raw) {
        for (const part of segment(raw, ":")) {
          const inner = part.replace(/^(?:(?:group|peer|not|has|in)-)+/, "");
          // `@custom-variant dark` may build on the dark it replaces, but two may not lean on each other.
          if (reading.includes(inner) && reading.at(-1) !== inner)
            throw new Error(`@custom-variant ${inner}: uses itself, through ${[...reading, inner].join(", ")}`);
          define(inner);
        }
        return placeSelf(raw, variants, theme);
      },
    });
    reading.pop();
    variants.custom(name, variant);
  };
  for (const [name] of defined) define(name);
}

/**
 * Registers the stylesheet's `@utility` classes and answers its `@apply` and
 * `@variant` rules. Utilities may use each other in any order, so each body is
 * read when first needed, and all of them once here so mistakes show early.
 */
function createExpander(theme: Theme, utilities: Utilities, variants: Variants, defined: Array<[string, string]>): Expander {
  const reading: string[] = [];
  const expander: Expander = {
    apply(classes) {
      const entries = classes.flatMap((raw) => (expandGroup(raw) ?? [raw]).map((member) => applyOne(member)));
      const sorted = withVariantOrder(entries, variants).sort(compareEntries);
      return mergeAtRules(sorted.flatMap((entry) => unwrapSelf(entry.nodes)));
    },
    variant: (raw) => placeSelf(raw, variants, theme),
  };
  function applyOne(raw: string): Entry {
    const entry = generate(raw, "&", theme, utilities, variants);
    if (entry) return entry;
    const fix = suggest(raw, utilities.names(), (option) => generate(option, "&", theme, utilities, variants) !== null);
    throw new Error(`@apply: unknown class "${raw}"${fix ? `, did you mean "${fix}"?` : ""}`);
  }
  const read = (body: string) => utilityNodes(expandDirectives(`&{${body}}`, expander).slice(2, -1));
  for (const [name, body] of defined) {
    if (name.endsWith("-*")) {
      let nodes: Node[] | null = null;
      utilities.extendFunctional(name.slice(0, -2), (candidate) => {
        nodes ??= read(body);
        return utilityFor(nodes, candidate, theme);
      });
      continue;
    }
    const builtIn = parseCandidate(name, utilities);
    if (builtIn?.kind === "functional") utilities.extend(name, () => utilities.build(builtIn) ?? []);
    let nodes: Node[] | null = null;
    utilities.extend(name, () => {
      if (nodes) return nodes;
      if (reading.includes(name)) throw new Error(`@apply: ${name} uses itself, through ${[...reading, name].join(", ")}`);
      reading.push(name);
      nodes = read(body);
      reading.pop();
      return nodes;
    });
  }
  for (const [name] of defined.filter(([name]) => !name.endsWith("-*"))) generate(name, "&", theme, utilities, variants);
  return expander;
}

/** Inside a rule for the element, `& { … }` is just its declarations. */
function unwrapSelf(nodes: Node[]): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (node.kind === "rule" && node.selector === "&") return node.nodes;
    return node.kind === "at" ? [{ ...node, nodes: unwrapSelf(node.nodes) }] : [node];
  });
}

/** Cuts every match of `pattern` out of `css`, leaving comments alone. */
function pullOut(css: string, pattern: RegExp): { pulled: string; rest: string } {
  const pulled: string[] = [];
  let rest = "";
  let index = 0;
  for (const match of mask(css, { keepStrings: true }).matchAll(pattern)) {
    pulled.push(match[0]);
    rest += css.slice(index, match.index);
    index = match.index + match[0].length;
  }
  return { pulled: pulled.join("\n"), rest: (rest + css.slice(index)).trim() };
}

/**
 * The author's own CSS around the framework import. `@import` rules are pulled
 * out because browsers ignore them after other rules, and `@layer a, b;`
 * statements before the import because they must stay ahead of the framework's.
 */
function splitUserCss(css: string): { layers: string; imports: string; before: string; after: string } {
  const { pulled: imports, rest } = pullOut(css, IMPORT);
  const marker = UTILITIES_MARKER.exec(mask(rest));
  if (!marker) return { layers: "", imports, before: "", after: rest };
  const { pulled: layers, rest: before } = pullOut(rest.slice(0, marker.index), LAYER_STATEMENT);
  const { rest: after } = pullOut(rest.slice(marker.index), new RegExp(UTILITIES_MARKER, "g"));
  return { layers, imports, before, after };
}

function indent(css: string): string {
  return css
    .trimEnd()
    .split("\n")
    .map((line) => (line ? `  ${line}` : line))
    .join("\n")
    .concat("\n");
}

function formatKeyframes(block: string): string {
  return block
    .replace(/\s+/g, " ")
    .replace(/\s*{\s*/g, " {\n")
    .replace(/;\s*/g, ";\n")
    .replace(/\s*}\s*/g, "\n}\n")
    .trim();
}

/** One class, fully generated, with its sort keys. Null when it is not a class we know. */
/** Real properties count up from 0. */
const BEFORE_EVERYTHING = -1;

function generate(...args: Parameters<typeof generateOne>): Entry | null {
  try {
    return generateOne(...args);
  } catch (error) {
    // `w-[theme(nope)]` is a class that does not exist.
    if (error instanceof FunctionError) return null;
    throw error;
  }
}

function generateOne(raw: string, selector: string, theme: Theme, utilities: Utilities, variants: Variants): Entry | null {
  const candidate = parseCandidate(raw, utilities);
  if (!candidate) return null;
  let nodes = built(candidate, theme, utilities);
  if (!nodes || nodes.length === 0) return null;
  if (candidate.important) nodes = markImportant(nodes);
  // Sort as Tailwind does: before fallbacks are added.
  const { order, count } = propertySort(nodes);
  nodes = addColorFallbacks(nodes, theme);

  const targets = applyVariants({ selectors: [selector], wrap: [] }, candidate.variants, variants, theme);
  if (!targets) return null;
  const printable = withoutSortHints(nodes);
  const out = targets.flatMap((target) => place(printable, target));
  const isComponent = candidate.kind === "static" && utilities.components.has(candidate.root);
  const sort = isComponent ? [BEFORE_EVERYTHING, ...order] : order;
  return { candidate: raw, nodes: out, variants: candidate.variants, variantSort: 0n, propertySort: sort, count };
}

/** A utility's nodes with their functions worked out. */
function built(candidate: Candidate, theme: Theme, utilities: Utilities): Node[] | null {
  const call = (nodes: Node[]): Node[] =>
    nodes.map((node) => {
      if (node.kind === "decl") return { ...node, value: callFunctions(node.value, theme) };
      return node.kind === "raw" ? node : { ...node, nodes: call(node.nodes) };
    });
  const nodes = utilities.build(withValue(candidate, theme));
  return nodes && call(nodes);
}

/** A value in brackets with its functions worked out, since `text-[...]` can be a size or a color. */
function withValue(candidate: Candidate, theme: Theme): Candidate {
  if (candidate.kind !== "functional" || candidate.value?.kind !== "arbitrary") return candidate;
  return { ...candidate, value: { ...candidate.value, value: callFunctions(candidate.value.value, theme) } };
}

/** Puts a utility's nodes under one variant target: its selectors, then its at-rule wrappers. */
function place(nodes: Node[], target: Target): Node[] {
  const own = nodes.filter((node) => node.kind !== "rule");
  // ::before and ::after render nothing without `content`.
  if (target.content && !own.some((node) => node.kind === "decl" && node.property === "content" && node.value === "var(--tw-content)")) {
    nodes = [decl("content", "var(--tw-content)"), ...nodes];
  }
  let out: Node[] = [];
  for (const selector of target.selectors) {
    for (const run of runs(nodes)) {
      if (run[0].kind === "rule")
        out.push(...run.map((node) => (node.kind === "rule" ? rule(node.selector.replaceAll("&", selector), node.nodes) : node)));
      else out.push(...(target.wrap.length ? splitAround(selector, run) : [rule(selector, run)]));
    }
  }
  for (const wrapper of [...target.wrap].reverse()) {
    const space = wrapper.indexOf(" ");
    const name = space === -1 ? wrapper : wrapper.slice(0, space);
    const params = space === -1 ? "" : wrapper.slice(space + 1);
    out = [atRule(name, params, out)];
  }
  return out;
}

/** Nested rules and the rest, in turns. Their order can decide which one wins, so it is kept. */
function runs(nodes: Node[]): Node[][] {
  const out: Node[][] = [];
  for (const node of nodes) {
    const last = out.at(-1);
    if (last && (last[0].kind === "rule") === (node.kind === "rule")) out[out.length - 1] = [...last, node];
    else out.push([node]);
  }
  return out;
}

/**
 * Inside a media query Tailwind does not nest at-rules in a style rule: the
 * rule is split, and each at-rule wraps its own copy of the selector.
 */
function splitAround(selector: string, nodes: Node[]): Node[] {
  const out: Node[] = [];
  let run: Node[] = [];
  for (const node of nodes) {
    if (node.kind === "at") {
      if (run.length) out.push(rule(selector, run));
      run = [];
      out.push({ ...node, nodes: [rule(selector, node.nodes)] });
    } else run.push(node);
  }
  if (run.length) out.push(rule(selector, run));
  return out;
}

function markImportant(nodes: Node[]): Node[] {
  return nodes.map((node) => {
    if (node.kind === "decl") return { ...node, important: true } satisfies Decl;
    if (node.kind === "rule" || node.kind === "at") return { ...node, nodes: markImportant(node.nodes) };
    return node;
  });
}

/**
 * Each variant in use gets a bit, in Tailwind's variant order; a rule's sort
 * key is the sum of its variants' bits. Variants that compare equal share one.
 */
function withVariantOrder(entries: Entry[], variants: Variants): Entry[] {
  const distinct = [...new Set(entries.flatMap((e) => e.variants))].map((raw) => variants.parse(raw));
  distinct.sort((a, z) => variants.compare(a, z));
  const bit = new Map<string, bigint>();
  let index = 0n;
  distinct.forEach((parsed, i) => {
    if (i > 0 && variants.compare(distinct[i - 1], parsed) !== 0) index++;
    bit.set(parsed.raw, 1n << index);
  });
  return entries.map((e) => ({ ...e, variantSort: e.variants.reduce((sum, raw) => sum | (bit.get(raw) ?? 0n), 0n) }));
}

/**
 * Sort key: the positions of the properties a utility sets. A `--tw-sort`
 * declaration stands in for the properties after it (space-x sorts as
 * column-gap) and is removed from the output.
 */
function propertySort(nodes: Node[]): { order: number[]; count: number } {
  const order = new Set<number>();
  let count = 0;
  let pinned = false;
  const queue = [...nodes];
  while (queue.length) {
    const node = queue.shift()!;
    if (node.kind === "decl") {
      count++;
      if (pinned) continue;
      if (node.property === "--tw-sort") {
        const index = ORDER.get(node.value);
        if (index !== undefined) {
          order.add(index);
          pinned = true;
          continue;
        }
      }
      const index = ORDER.get(node.property);
      if (index !== undefined) order.add(index);
    } else if (node.kind === "rule" || node.kind === "at") queue.push(...node.nodes);
  }
  return { order: [...order].sort((a, b) => a - b), count };
}

function withoutSortHints(nodes: Node[]): Node[] {
  return nodes
    .filter((node) => !(node.kind === "decl" && node.property === "--tw-sort"))
    .map((node) => (node.kind === "rule" || node.kind === "at" ? { ...node, nodes: withoutSortHints(node.nodes) } : node));
}

function compareEntries(a: Entry, z: Entry): number {
  if (a.variantSort !== z.variantSort) return a.variantSort < z.variantSort ? -1 : 1;
  let offset = 0;
  while (offset < a.propertySort.length && offset < z.propertySort.length && a.propertySort[offset] === z.propertySort[offset]) offset++;
  return (
    (a.propertySort[offset] ?? Number.POSITIVE_INFINITY) - (z.propertySort[offset] ?? Number.POSITIVE_INFINITY) ||
    z.count - a.count ||
    compare(a.candidate, z.candidate)
  );
}

/** Neighbouring identical at-rules print as one block. */
function mergeAtRules(nodes: Node[]): Node[] {
  const out: Node[] = [];
  for (const node of nodes) {
    const last = out.at(-1);
    if (node.kind === "at" && last?.kind === "at" && last.name === node.name && last.params === node.params && node.nodes.length) {
      out[out.length - 1] = { ...last, nodes: mergeAtRules([...last.nodes, ...node.nodes]) };
    } else out.push(node);
  }
  return out;
}

function walkDecls(nodes: Node[], visit: (decl: Decl) => void): void {
  for (const node of nodes) {
    if (node.kind === "decl") visit(node);
    else if (node.kind === "rule" || node.kind === "at") walkDecls(node.nodes, visit);
  }
}

/** Theme variables the output refers to, following var() chains inside the theme. */
function usedVariables(nodes: Node[], theme: Theme, themes: Themes, extraCss: string): Set<string> {
  const used = new Set<string>();
  const queue: string[] = [];
  walkDecls(nodes, (decl) => queue.push(...referencedVars(decl.value)));
  queue.push(...referencedVars(extraCss));
  while (queue.length) {
    const name = queue.pop()!;
    if (used.has(name) || !theme.values.has(name)) continue;
    used.add(name);
    queue.push(...referencedVars(theme.values.get(name)!));
    for (const { values } of themes.all.values()) queue.push(...referencedVars(values.get(name) ?? ""));
    // A font size brings its paired line height along.
    for (const companion of theme.values.keys()) if (companion.startsWith(`${name}--`)) queue.push(companion);
  }
  return used;
}

function usedProperties(nodes: Node[]): string[] {
  const names = new Set<string>();
  walkDecls(nodes, (decl) => {
    if (decl.property.startsWith("--tw-")) names.add(decl.property);
    for (const name of referencedVars(decl.value)) if (name.startsWith("--tw-")) names.add(name);
  });
  return [...names];
}

const definesKeyframes = (css: string, name: string) => new RegExp(`@keyframes\\s+["']?${name}["']?\\s*\\{`).test(css);

/** Whether hand-written CSS reaches a theme keyframe, directly or through `var(--animate-*)`. */
function cssUsesAnimation(css: string, name: string, theme: Theme): boolean {
  const resolved = css.replace(/var\((--[\w-]+)\)/g, (match, variable) => theme.get(variable) ?? match);
  return new RegExp(`animation(-name)?\\s*:[^;}]*(?<![\\w-])${name}(?![\\w-])`).test(resolved);
}

function usesAnimation(nodes: Node[], name: string, theme: Theme): boolean {
  let hit = false;
  walkDecls(nodes, (decl) => {
    if (decl.property !== "animation" && decl.property !== "animation-name") return;
    const value = decl.value.replace(/var\((--[\w-]+)\)/g, (match, variable) => theme.get(variable) ?? match);
    if (new RegExp(`(^|\\s)${name}(\\s|$)`).test(value)) hit = true;
  });
  return hit;
}
