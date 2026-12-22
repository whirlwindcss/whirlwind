import { referencedVars } from "../css";
import { mask } from "../mask";
import { distance } from "../suggest";
import { matchBrace, readBlock, stripComments, Theme } from "../theme";
import type { VariantResult } from "../variants";
import { BUILT_IN } from "./built-in";
import { derive, type Scheme, type ThemeValues, TOKENS } from "./derive";

const LIST = /@themes\s+([^;{}]+?)\s*(?:;|$)/g;
const NAMED = /@theme\s+(?:"([\w-]+)"|'([\w-]+)')\s*\{/g;

/** The words Tailwind allows between `@theme` and its block. */
const OPTION = /^(?:default|inline|static|reference|prefix\(.*\))$/;

/** The themes a stylesheet asks for: the default first, then the rest in order. */
export class Themes {
  constructor(
    readonly all: ReadonlyMap<string, ThemeValues>,
    readonly keyframes: ReadonlyMap<string, string> = new Map(),
  ) {}

  get names(): string[] {
    return [...this.all.keys()];
  }

  /** Follows the system until someone chooses: the first theme with the scheme the default lacks. */
  private get counterpart(): [string, ThemeValues] | undefined {
    const [first, ...others] = this.all;
    return others.find(([, theme]) => theme.scheme !== first[1].scheme);
  }

  /** `:root` takes the default theme's values. This is everything else, for the tokens in use. */
  print(used: ReadonlySet<string>): string {
    if (this.all.size === 0) return "";
    const body = ({ scheme, values }: ThemeValues) =>
      [`color-scheme: ${scheme};`, ...[...values].filter(([name]) => used.has(name)).map(([name, value]) => `${name}: ${value};`)]
        .map((line) => `  ${line}\n`)
        .join("");
    const system = this.counterpart;
    const follow = system
      ? `@media (prefers-color-scheme: ${system[1].scheme}) {\n  :root:not([data-theme]) {\n${body(system[1]).replace(/^/gm, "  ").trimEnd()}\n  }\n}\n`
      : "";
    return follow + [...this.all].map(([name, theme]) => `[data-theme="${name}"] {\n${body(theme)}}\n`).join("");
  }

  get defaultScheme(): Scheme | null {
    return this.all.values().next().value?.scheme ?? null;
  }

  /**
   * `dark:` when there are themes: inside any dark theme, and on a page with no
   * theme chosen whenever the default shows dark. Null when there are no themes.
   */
  darkVariant(): VariantResult | null {
    return this.all.size === 0 ? null : { ...this.schemeVariant("dark"), not: this.schemeVariant("light") };
  }

  private schemeVariant(scheme: Scheme): VariantResult {
    const inside = (selectors: string[]) => selectors.flatMap((selector) => [selector, `${selector} *`]).join(", ");
    const named = [...this.all].map(([name, theme]) => ({ selector: `[data-theme="${name}"]`, matches: theme.scheme === scheme }));
    const mine = named.filter((theme) => theme.matches).map((theme) => theme.selector);
    const others = named.filter((theme) => !theme.matches).map((theme) => theme.selector);
    const branches: VariantResult[] = [];
    if (mine.length) {
      // A light section inside a dark one is light again.
      const nested = mine.flatMap((outer) => others.map((inner) => `${outer} ${inner}`));
      branches.push({ ahead: true, selector: `&:where(${inside(mine)})${nested.length ? `:not(:where(${inside(nested)}))` : ""}` });
    }
    const opposite = scheme === "dark" ? "light" : "dark";
    const unchosen = "&:where(:root:not([data-theme]), :root:not([data-theme]) *):not(:where([data-theme], [data-theme] *))";
    if (this.defaultScheme === scheme) {
      branches.push({ ahead: true, selector: unchosen, wrap: this.counterpart ? [`media not (prefers-color-scheme: ${opposite})`] : [] });
    } else if (this.counterpart) branches.push({ ahead: true, selector: unchosen, wrap: [`media (prefers-color-scheme: ${scheme})`] });
    return branches.length ? { branches } : { ahead: true, selector: "&:not(*)" };
  }
}

function checkName(name: string, known: string[]): void {
  if (known.includes(name)) return;
  const close = known.map((option) => [distance(name, option), option] as const).sort((a, z) => a[0] - z[0])[0];
  throw new Error(
    `@themes: unknown theme "${name}"${close && close[0] <= 2 ? `, did you mean "${close[1]}"?` : `. Built in: ${Object.keys(BUILT_IN).join(", ")}`}`,
  );
}

type Block = { values: Map<string, string>; keyframes: Map<string, string> };

function readNamedBlock(body: string): Block {
  const block = new Theme();
  readBlock(body, block);
  const scheme = /(?:^|[;\s])color-scheme\s*:\s*(light|dark)\s*(?:;|$)/.exec(stripComments(body))?.[1];
  return { values: new Map([...(scheme ? [["color-scheme", scheme] as const] : []), ...block.values]), keyframes: block.keyframes };
}

/**
 * Tokens that must be written again in every theme: whatever any theme sets,
 * and anything built from those. A `var()` inside a token is worked out where
 * the token is declared, so a shadow using `--color-line` would otherwise keep
 * the page's line color inside a section with a theme of its own.
 */
function themedTokens(theme: Theme, all: Iterable<ThemeValues>): Map<string, string> {
  const changed = new Set([...all].flatMap(({ values }) => [...values.keys()]));
  const depends = new Map([...theme.values].map(([name, value]) => [name, referencedVars(value)]));
  for (let size = -1; size !== changed.size; ) {
    size = changed.size;
    for (const [name, references] of depends) if (references.some((reference) => changed.has(reference))) changed.add(name);
  }
  return new Map([...theme.values].filter(([name]) => changed.has(name)));
}

/** Rules that look like themes but are not would otherwise vanish or land on the whole page. */
function rejectMistakes(css: string): void {
  const bare = mask(css);
  if (/@themes(?![\w-])/.test(bare)) throw new Error("@themes needs a list that ends with a semicolon, like @themes light, dark;");
  for (const match of mask(css, { keepStrings: true }).matchAll(/@theme\s+([^{};]*?)\s*\{/g)) {
    if (bare[match.index] !== "@" || match[1].split(/\s+/).every((word) => word === "" || OPTION.test(word))) continue;
    throw new Error(`@theme ${match[1]}: write the name in quotes, using letters, numbers and dashes, like @theme "my-brand"`);
  }
}

/** `css` without the given ranges. */
function cut(css: string, ranges: Array<[number, number]>): string {
  let rest = "";
  let index = 0;
  for (const [start, end] of [...ranges].sort((a, z) => a[0] - z[0])) {
    rest += css.slice(index, start);
    index = end;
  }
  return rest + css.slice(index);
}

/** Built-in values, then the plain `@theme` block, which speaks for every theme, then the theme's own block. */
function resolveThemes(theme: Theme, listed: string[], own: ReadonlyMap<string, Block>): Themes {
  const builtIn = Object.keys(BUILT_IN);
  const changed = [...own.keys()].find((name) => name in BUILT_IN);
  if (listed.length === 0 && changed) {
    throw new Error(`@theme "${changed}" changes a built-in theme, but none are turned on. Add a list, like @themes light, dark;`);
  }
  const names = new Set([...listed.flatMap((name) => (name === "all" ? builtIn : name)), ...own.keys()]);
  for (const name of names) checkName(name, [...builtIn, ...own.keys()]);
  const variables = [...TOKENS.map((token) => `--color-${token}`), ...Object.keys(BUILT_IN.light).filter((key) => key.startsWith("--ww-"))];
  const everywhere = variables.flatMap((variable) => {
    const value = theme.get(variable);
    return value === undefined ? [] : [[variable, value] as const];
  });
  const all = new Map(
    [...names].map((name) => {
      const values = new Map([...Object.entries(BUILT_IN[name] ?? {}), ...everywhere, ...(own.get(name)?.values ?? [])]);
      return [name, derive(name, values, (variable) => theme.get(variable))] as const;
    }),
  );
  const shared = themedTokens(theme, all.values());
  return new Themes(
    new Map([...all].map(([name, { scheme, values }]) => [name, { scheme, values: new Map([...shared, ...values]) }])),
    new Map([...own.values()].flatMap(({ keyframes }) => [...keyframes])),
  );
}

/**
 * Reads `@themes light, dark;` and `@theme "name" { }` out of a stylesheet. The
 * plain `@theme { }` block is left for extractTheme.
 */
export function extractThemes(css: string): { rest: string; resolve: (theme: Theme) => Themes } {
  const own = new Map<string, Block>();
  const listed: string[] = [];
  const cuts: Array<[number, number]> = [];
  const bare = mask(css);
  for (const match of mask(css, { keepStrings: true }).matchAll(NAMED)) {
    if (bare[match.index] !== "@") continue;
    const open = match.index + match[0].length - 1;
    const close = matchBrace(bare, open);
    const name = match[1] ?? match[2];
    const block = readNamedBlock(css.slice(open + 1, close));
    const before = own.get(name);
    own.set(name, {
      values: new Map([...(before?.values ?? []), ...block.values]),
      keyframes: new Map([...(before?.keyframes ?? []), ...block.keyframes]),
    });
    cuts.push([match.index, close + 1]);
  }
  for (const match of bare.matchAll(LIST)) {
    const names = match[1].split(",").map((name) => name.trim());
    listed.push(...names.filter(Boolean));
    cuts.push([match.index, match.index + match[0].length]);
  }
  const rest = cut(css, cuts);
  rejectMistakes(rest);
  return { rest, resolve: (theme) => resolveThemes(theme, listed, own) };
}
