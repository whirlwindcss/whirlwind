import { type Modifier, segment, type Value } from "./candidate";
import type { Decl, Node } from "./css";
import { closing } from "./functions";
import type { Theme } from "./theme";
import { isPositiveInteger, isQuarterMultiple } from "./utilities/effects-color";
import { inferDataType, isDataType } from "./utilities/infer-type";
import type { Functional, Output } from "./utilities/registry";

/** What `--value()` stands for. A ratio such as `3/4` uses the modifier up. */
type Found = { text: string; isRatio?: boolean };
/** What happened while reading one class. */
type Tally = { value: boolean; valueFound: boolean; modifier: boolean; modifierFound: boolean; isRatio: boolean };

const CALL = /--(value|modifier)\(/;
const BARE = ["integer", "number", "percentage", "ratio"] as const;

/**
 * The rules for a class made by `@utility name-*`. Follows Tailwind: a
 * declaration whose `--value()` finds nothing is left out, and with none found
 * there is no class.
 */
export function utilityFor(body: Node[], candidate: Functional, theme: Theme): Output | null {
  if (candidate.negative) return null;
  const tally: Tally = { value: false, valueFound: false, modifier: false, modifierFound: false, isRatio: false };
  const ratios = new Set<Node>();
  const plain = new Set<Node>();
  const read = (nodes: Node[]): Node[] =>
    nodes.flatMap((node): Node[] => {
      if (node.kind === "rule" || node.kind === "at") {
        const inner = read(node.nodes);
        return inner.length || node.nodes.length === 0 ? [{ ...node, nodes: inner }] : [];
      }
      if (node.kind !== "decl" || !CALL.test(node.value)) return [node];
      const filled = fill(node, candidate, theme, tally);
      if (!filled) return [];
      if (filled.usesValue) (filled.isRatio ? ratios : plain).add(filled.node);
      return [filled.node];
    });
  const out = read(body);
  if (!tally.valueFound || (tally.modifier && !tally.modifierFound && candidate.modifier)) return null;
  if (tally.isRatio && tally.modifierFound) return null;
  if (candidate.modifier && !tally.isRatio && !tally.modifierFound) return null;
  return tally.isRatio ? without(out, plain) : out;
}

function without(nodes: Node[], dropped: Set<Node>): Node[] {
  return nodes
    .filter((node) => !dropped.has(node))
    .map((node) => (node.kind === "rule" || node.kind === "at" ? { ...node, nodes: without(node.nodes, dropped) } : node));
}

/** One declaration with its calls replaced, or null when one of them finds nothing. */
function fill(
  node: Decl,
  { value, modifier }: Functional,
  theme: Theme,
  tally: Tally,
): { node: Decl; isRatio: boolean; usesValue: boolean } | null {
  let text = "";
  let rest = node.value;
  let isRatio = false;
  let usesValue = false;
  // What is filled in is never read again. A class can hold anything, even another call.
  for (let match = CALL.exec(rest); match; match = CALL.exec(rest)) {
    const isValue = match[1] === "value";
    const from = match.index + match[0].length;
    const args = rest.slice(from, closing(rest, from));
    if (isValue) tally.value = usesValue = true;
    else tally.modifier = true;
    const found = resolve(isValue ? value : modifier, segment(args, ","), theme);
    if (!found) return null;
    if (isValue) tally.valueFound = true;
    else tally.modifierFound = true;
    if (found.isRatio) tally.isRatio = isRatio = true;
    text += rest.slice(0, match.index) + found.text;
    rest = rest.slice(from + args.length + 1);
  }
  return { node: { ...node, value: text + rest }, isRatio, usesValue };
}

function resolve(value: Value | Modifier | null, options: string[], theme: Theme): Found | null {
  for (const option of options.map((one) => one.trim())) {
    const found = value === null ? byDefault(option) : value.kind === "named" ? named(value, option, theme) : arbitrary(value, option);
    if (found) return found;
  }
  return null;
}

type Named = { value: string; fraction?: string | null };

/** `--default(4)`, for the class without a value. */
function byDefault(option: string): Found | null {
  const match = /^--default\((.*)\)$/.exec(option);
  return match ? { text: match[1].trim() } : null;
}

function named(value: Named, option: string, theme: Theme): Found | null {
  const quoted = /^(["'])(.*)\1$/.exec(option);
  if (quoted) return quoted[2] === value.value ? { text: value.value } : null;
  if (option.startsWith("--") && !option.includes("(")) {
    // `--text-*--line-height` is a value kept next to another.
    const [namespace, beside = ""] = option.split("-*");
    const name = theme.resolveName(value.value, [namespace]);
    if (name === null) return null;
    const text = beside ? theme.companion(name, beside.slice(2)) : theme.reference(name);
    return text === null ? null : { text };
  }
  const type = BARE.find((one) => one === option);
  return type ? bare(value, type) : null;
}

function bare(value: Named, type: (typeof BARE)[number]): Found | null {
  if (type === "ratio") {
    const sides = value.fraction?.split("/") ?? [];
    return sides.length === 2 && sides.every(isPositiveInteger) ? { text: sides.join(" / "), isRatio: true } : null;
  }
  const isOne = {
    integer: isPositiveInteger,
    number: isQuarterMultiple,
    percentage: (text: string) => text.endsWith("%") && isPositiveInteger(text.slice(0, -1)),
  }[type];
  return isOne(value.value) ? { text: value.value } : null;
}

function arbitrary(value: { value: string; dataType?: string | null }, option: string): Found | null {
  const wanted = /^\[(.+)\]$/.exec(option)?.[1];
  if (!wanted) return null;
  if (wanted === "*") return { text: value.value };
  if (value.dataType) return value.dataType === wanted ? { text: value.value } : null;
  return isDataType(wanted) && inferDataType(value.value, [wanted]) !== null ? { text: value.value } : null;
}
