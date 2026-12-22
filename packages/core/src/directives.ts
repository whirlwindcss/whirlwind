import { segment } from "./candidate";
import { type Node, print } from "./css";
import { mask } from "./mask";
import { parseCss } from "./parse-css";
import { matchBrace } from "./theme";
import type { Target, VariantResult } from "./variants";

/** What a stylesheet defines with `@utility` and `@custom-variant`. */
export type Definitions = {
  rest: string;
  /** Each class name with the CSS written for it, in order. */
  utilities: Array<[name: string, body: string]>;
  /** Each variant, read once the others are known, since one may use another. */
  variants: Array<[name: string, read: (expander: Pick<Expander, "variant">) => VariantResult]>;
};

/** What `@apply` and `@variant` need from the compiler. */
export type Expander = {
  /** The classes' rules, written for the element `&`. Throws on an unknown class. */
  apply(classes: string[]): Node[];
  /** Where a variant such as `dark:hover` puts `&`, or null when there is no such variant. */
  variant(raw: string): Target[] | null;
};

type Block = { start: number; end: number; name: string; body: string | null; nested: boolean };

/** Finds `@utility` and `@custom-variant` rules, and takes them out of the stylesheet. */
export function extractDefinitions(css: string): Definitions {
  const blocks = findBlocks(css, "utility").map((block) => ({ ...block, kind: "utility" as const }));
  const variants = findBlocks(css, "custom-variant").map((block) => ({ ...block, kind: "custom-variant" as const }));
  const all = [...blocks, ...variants].sort((a, z) => a.start - z.start);
  let rest = "";
  let index = 0;
  for (const block of all) {
    if (block.nested) throw new Error(`@${block.kind}: cannot go inside another rule`);
    rest += css.slice(index, block.start);
    index = block.end;
  }
  return {
    rest: rest + css.slice(index),
    utilities: blocks.map((block) => [utilityName(block), block.body ?? ""]),
    variants: variants.map(readVariant),
  };
}

function utilityName({ name, body }: Block): string {
  if (name.endsWith("-*")) throw new Error(`@utility ${name}: names ending in -* are not supported yet`);
  if (!/^-?[a-z][\w./%-]*$/i.test(name)) throw new Error(`@utility ${name}: use a name made of letters, numbers and dashes`);
  if (body === null) throw new Error(`@utility ${name}: needs a { } block`);
  return name;
}

/** Every `@directive name { … }` or `@directive name …;` that is real CSS, not part of a comment or string. */
function findBlocks(css: string, directive: string): Block[] {
  const bare = mask(css);
  const blocks: Block[] = [];
  const depthAt = depthReader(bare);
  for (const match of bare.matchAll(new RegExp(`@${directive}(?![\\w-])([^{};]*)([{;]|$)`, "g"))) {
    const start = match.index;
    const stop = start + match[0].length;
    const name = css.slice(start + directive.length + 1, stop - match[2].length).trim();
    const close = match[2] === "{" ? matchBrace(bare, stop - 1) : null;
    const nested = depthAt(start) > 0;
    blocks.push({ start, end: close === null ? stop : close + 1, name, body: close === null ? null : css.slice(stop, close), nested });
  }
  return blocks;
}

/** How many blocks are open at an index. Indexes must go up, so the file is read once. */
function depthReader(bare: string): (index: number) => number {
  let depth = 0;
  let at = 0;
  return (index) => {
    for (; at < index; at++) {
      if (bare[at] === "{") depth++;
      else if (bare[at] === "}") depth--;
    }
    return depth;
  };
}

/** `@custom-variant dark (&:where(.dark, .dark *));`, or a block with `@slot` where the class goes. */
function readVariant({ name: head, body }: Block): Definitions["variants"][number] {
  const [, name, short] = /^(\S+)\s*([\s\S]*)$/.exec(head) ?? [];
  if (!name || !/^[\w@-]+$/.test(name)) throw new Error("@custom-variant: needs a name made of letters, numbers and dashes");
  if (body !== null) {
    const read = (expander: Pick<Expander, "variant">) => {
      const branches = slots(parseCss(expandVariants(body, expander)), { selector: "&", wrap: [] });
      if (branches.length === 0) throw new Error(`@custom-variant ${name}: needs an @slot where the classes go`);
      return branches.length === 1 ? branches[0] : { branches };
    };
    return [name, read];
  }
  if (!short.startsWith("(") || !short.endsWith(")")) {
    throw new Error(`@custom-variant ${name}: needs a selector in parentheses, like (&:where(.${name}, .${name} *))`);
  }
  const parts = segment(short.slice(1, -1), ",").map((part) => part.trim().replace(/\s+/g, " "));
  if (parts.some((part) => part === "")) throw new Error(`@custom-variant ${name}: has an empty selector`);
  const selectors = parts.filter((part) => !part.startsWith("@")).map(within);
  const branches: VariantResult[] = [
    ...(selectors.length ? [{ selector: selectors.length === 1 ? selectors[0] : selectors }] : []),
    ...parts.filter((part) => part.startsWith("@")).map((part) => ({ wrap: [part.slice(1)] })),
  ];
  return [name, () => (branches.length === 1 ? branches[0] : { branches })];
}

/** One result for each way down to an `@slot`. */
function slots(nodes: Node[], at: { selector: string; wrap: string[] }): VariantResult[] {
  return nodes.flatMap((node): VariantResult[] => {
    if (node.kind === "rule") return slots(node.nodes, { ...at, selector: within(node.selector).replaceAll("&", at.selector) });
    if (node.kind !== "at") return [];
    if (node.name !== "slot") return slots(node.nodes, { ...at, wrap: [...at.wrap, `${node.name} ${node.params}`.trim()] });
    return [{ ...(at.selector === "&" ? {} : { selector: at.selector }), ...(at.wrap.length ? { wrap: at.wrap } : {}) }];
  });
}

/** A nested selector without `&` means something inside the element. */
function within(selector: string): string {
  if (selector.includes("&")) return selector;
  return segment(selector, ",")
    .map((part) => `& ${part.trim()}`)
    .join(", ");
}

/** The nodes of an `@utility` body, ready to be placed under the class's own selector. */
export function utilityNodes(body: string): Node[] {
  return parseCss(body).map((node) => (node.kind === "rule" ? { ...node, selector: within(node.selector) } : node));
}

/** Replaces every `@variant` and `@apply` with the CSS it stands for. */
export function expandDirectives(css: string, expander: Expander): string {
  return expandApply(expandVariants(css, expander), expander);
}

function expandVariants(css: string, expander: Pick<Expander, "variant">): string {
  let out = "";
  let index = 0;
  for (const block of findBlocks(css, "variant")) {
    // Inside one already written out.
    if (block.start < index) continue;
    if (block.body === null) throw new Error(`@variant ${block.name}: needs a { } block`);
    const body = expandVariants(block.body, expander);
    const rules = segment(block.name, ",").flatMap((part) => {
      const raw = part.trim();
      const targets = expander.variant(raw);
      if (!targets) throw new Error(`@variant: unknown variant "${raw}"`);
      return targets.map((target) => wrapIn(target, body));
    });
    out += css.slice(index, block.start) + rules.join("\n");
    index = block.end;
  }
  return out + css.slice(index);
}

function wrapIn({ selectors, wrap }: Target, body: string): string {
  const selector = selectors.join(", ");
  const heads = [...wrap.map((prelude) => `@${prelude}`), ...(selector === "&" ? [] : [selector])];
  return heads.reduceRight((inner, head) => `${head} {${inner}}`, body);
}

function expandApply(css: string, expander: Expander): string {
  const bare = mask(css);
  let out = "";
  let index = 0;
  const insideRule = ruleReader(bare);
  for (const match of bare.matchAll(/@apply(?![\w-])([^;{}]*)(?:;|(?=\})|$)/g)) {
    if (!insideRule(match.index)) throw new Error("@apply: put it inside a rule, like .card { @apply p-4; }");
    const start = match.index + "@apply".length;
    const written = mask(css.slice(start, start + match[1].length), { keepStrings: true });
    const pad = /[ \t]*$/.exec(css.slice(Math.max(index, match.index - 80), match.index))?.[0] ?? "";
    const nodes = expander.apply(written.split(/\s+/).filter(Boolean));
    out += css.slice(index, match.index) + print(nodes).trimEnd().replaceAll("\n", `\n${pad}`);
    index = match.index + match[0].length;
  }
  return out + css.slice(index);
}

/**
 * Whether an index is inside a style rule. At-rules such as @media and @layer
 * hold rules, so on their own they give `@apply` no element. Indexes must go up.
 */
function ruleReader(bare: string): (index: number) => boolean {
  const heads: string[] = [];
  let from = 0;
  let at = 0;
  return (index) => {
    for (; at < index; at++) {
      const char = bare[at];
      if (char === "{") heads.push(bare.slice(from, at).trim());
      else if (char === "}") heads.pop();
      if (char === "{" || char === "}" || char === ";") from = at + 1;
    }
    return heads.some((head) => !head.startsWith("@"));
  };
}
