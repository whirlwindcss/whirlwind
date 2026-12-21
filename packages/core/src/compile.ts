import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCandidate } from "./candidate";
import { addColorFallbacks } from "./color-fallback";
import { atRule, type Decl, decl, escapeClass, type Node, print, referencedVars, rule } from "./css";
import { expandGroup } from "./group";
import PROPERTY_ORDER from "./property-order";
import { suggest } from "./suggest";
import { extractTheme, type Theme } from "./theme";
import { createUtilities, propertyRules, type Utilities } from "./utilities/index";
import { applyVariants, createVariants, type Target, type Variants } from "./variants";
import { compare } from "./vendor/compare";

const here = import.meta.dir;
const read = (file: string) => readFileSync(join(here, file), "utf8");
const ORDER = new Map(PROPERTY_ORDER.map((property, index) => [property, index]));

export type Compiler = {
  /** CSS for exactly these classes, plus whatever the stylesheet already held. */
  build(candidates: Iterable<string>): string;
  /** Why a grouped class produced nothing, with a suggested fix. Empty when it is fine or not a group. */
  check(raw: string): string[];
  theme: Theme;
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
  const usesFramework = /@import\s+["']@whirlwindcss\/core["']\s*;/.test(input);
  let css = input;
  let preflight = "";
  if (usesFramework) {
    css = css.replace(/@import\s+["']@whirlwindcss\/core["']\s*;/, `${read("theme.css")}\n@whirlwind utilities;`);
    preflight = read("preflight.css");
  }
  css = css.replace(/@import\s+["']@whirlwindcss\/core\/theme(\.css)?["']\s*;/, read("theme.css"));

  const { theme, rest } = extractTheme(css);
  const utilities = createUtilities(theme);
  const variants = createVariants(theme);
  const cache = new Map<string, Entry[]>();

  /** A class's rules. A group yields one entry per member, all under the group's selector. */
  function entries(raw: string): Entry[] {
    const hit = cache.get(raw);
    if (hit) return hit;
    const members = expandGroup(raw);
    let result: Entry[] = [];
    if (members === null) {
      const single = generate(raw, raw, theme, utilities, variants);
      if (single) result = [single];
    } else {
      for (const member of members) {
        const generated = generate(member, raw, theme, utilities, variants);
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
    utilities,
    variants,
    check(raw) {
      const members = expandGroup(raw);
      if (members === null || entries(raw).length > 0) return [];
      if (members.length === 0) return [`${raw}: a group needs variants and members, like hover:(underline,text-white), with no spaces`];
      const works = (candidate: string) => entries(candidate).length > 0;
      return members
        .filter((member) => !works(member))
        .map((member) => {
          const fix = suggest(member, utilities.names(), works);
          return `${raw}: unknown class "${member}"${fix ? `, did you mean "${fix}"?` : ""}`;
        });
    },
    build(candidates) {
      const all = [...new Set(candidates)].flatMap(entries);
      const sorted = withVariantOrder(all, variants);
      sorted.sort(compareEntries);
      const nodes = mergeAtRules(sorted.flatMap((e) => e.nodes));
      const generated = print(nodes);

      const used = usedVariables(nodes, theme, preflight);
      const rootVars = [...theme.values].filter(([name]) => used.has(name));
      const keyframes = [...theme.keyframes].filter(([name]) => usesAnimation(nodes, name, theme)).map(([, block]) => block);
      const properties = propertyRules(usedProperties(nodes), utilities);

      const themeCss = rootVars.length ? `:root, :host {\n${rootVars.map(([n, v]) => `  ${n}: ${v};`).join("\n")}\n}\n` : "";
      let after = properties.length ? print(properties) : "";
      if (keyframes.length) after += `${keyframes.map(formatKeyframes).join("\n")}\n`;

      if (usesFramework) {
        return [
          "/*! Whirlwind CSS | MIT License */",
          "@layer theme, base, components, utilities;",
          `@layer theme {\n${indent(themeCss)}}`,
          `@layer base {\n${indent(preflight)}}`,
          `@layer utilities {\n${indent(generated)}}`,
          after,
        ]
          .filter(Boolean)
          .join("\n");
      }
      const marker = /@(whirlwind|tailwind)\s+utilities\s*;/;
      const body = marker.test(rest) ? rest.replace(marker, generated) : rest + generated;
      return `${`${themeCss}${body.trim()}\n${after}`.trim()}\n`;
    },
  };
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
function generate(raw: string, className: string, theme: Theme, utilities: Utilities, variants: Variants): Entry | null {
  const candidate = parseCandidate(raw, utilities);
  if (!candidate) return null;
  let nodes = utilities.build(candidate);
  if (!nodes || nodes.length === 0) return null;
  if (candidate.important) nodes = markImportant(nodes);
  // Sort as Tailwind does: before fallbacks are added.
  const { order, count } = propertySort(nodes);
  nodes = addColorFallbacks(nodes, theme);

  const targets = applyVariants({ selectors: [`.${escapeClass(className)}`], wrap: [] }, candidate.variants, variants, theme);
  if (!targets) return null;
  const printable = withoutSortHints(nodes);
  const out = targets.flatMap((target) => place(printable, target));
  return { candidate: raw, nodes: out, variants: candidate.variants, variantSort: 0n, propertySort: order, count };
}

/** Puts a utility's nodes under one variant target: its selectors, then its at-rule wrappers. */
function place(nodes: Node[], target: Target): Node[] {
  let own = nodes.filter((node) => node.kind !== "rule");
  const nested = nodes.filter((node): node is Extract<Node, { kind: "rule" }> => node.kind === "rule");
  // ::before and ::after render nothing without `content`.
  if (target.content && !own.some((node) => node.kind === "decl" && node.property === "content" && node.value === "var(--tw-content)")) {
    own = [decl("content", "var(--tw-content)"), ...own];
  }
  let out: Node[] = [];
  for (const selector of target.selectors) {
    if (own.length) out.push(...(target.wrap.length ? splitAround(selector, own) : [rule(selector, own)]));
    for (const child of nested) out.push(rule(child.selector.replaceAll("&", selector), child.nodes));
  }
  for (const wrapper of [...target.wrap].reverse()) {
    const space = wrapper.indexOf(" ");
    const name = space === -1 ? wrapper : wrapper.slice(0, space);
    const params = space === -1 ? "" : wrapper.slice(space + 1);
    out = [atRule(name, params, out)];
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
function usedVariables(nodes: Node[], theme: Theme, extraCss: string): Set<string> {
  const used = new Set<string>();
  const queue: string[] = [];
  walkDecls(nodes, (decl) => queue.push(...referencedVars(decl.value)));
  queue.push(...referencedVars(extraCss));
  while (queue.length) {
    const name = queue.pop()!;
    if (used.has(name) || !theme.values.has(name)) continue;
    used.add(name);
    queue.push(...referencedVars(theme.values.get(name)!));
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

function usesAnimation(nodes: Node[], name: string, theme: Theme): boolean {
  let hit = false;
  walkDecls(nodes, (decl) => {
    if (decl.property !== "animation") return;
    const value = decl.value.replace(/var\((--[\w-]+)\)/g, (match, variable) => theme.get(variable) ?? match);
    if (new RegExp(`(^|\\s)${name}(\\s|$)`).test(value)) hit = true;
  });
  return hit;
}
