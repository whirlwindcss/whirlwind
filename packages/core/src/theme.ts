import { callFunctions, FunctionError } from "./functions";
import { mask } from "./mask";

/**
 * The design tokens: every `--name: value` inside `@theme { }` blocks, kept in
 * the order they were declared so the emitted `:root` block is stable.
 */
export class Theme {
  readonly values = new Map<string, string>();
  readonly keyframes = new Map<string, string>();

  /** Tokens from `@theme inline`: classes use the value itself, so it is worked out on the element, not on :root. */
  private readonly inline = new Set<string>();

  /** Values whose functions are not worked out yet, and those being worked out now. */
  private readonly waiting = new Set<string>();
  private readonly busy = new Set<string>();

  set(name: string, value: string, inline = false): void {
    this.values.set(name, value);
    if (inline) this.inline.add(name);
    else this.inline.delete(name);
  }

  /** How a class refers to a token that exists. */
  reference(name: string): string {
    return (this.inline.has(name) && this.values.get(name)) || `var(${name})`;
  }

  /** Works out `--spacing()` and the like in the theme's own values, once all of them are known. */
  callFunctions(): void {
    for (const name of this.values.keys()) this.waiting.add(name);
    for (const name of this.values.keys()) this.get(name);
    for (const [name, frames] of this.keyframes) this.keyframes.set(name, callFunctions(frames, this));
  }

  get(name: string): string | undefined {
    if (this.waiting.has(name)) this.workOut(name);
    return this.values.get(name);
  }

  /** One value can use another that comes after it. */
  private workOut(name: string): void {
    if (this.busy.has(name)) throw new FunctionError(`${name}: its value refers to itself`);
    this.busy.add(name);
    this.values.set(name, callFunctions(this.values.get(name) ?? "", this));
    this.busy.delete(name);
    this.waiting.delete(name);
  }

  /**
   * The first `--namespace-key` that exists, as a `var()` reference. Mirrors
   * Tailwind: `bg-red-500` looks up `--color-red-500` and uses the variable,
   * so a theme change re-themes without a rebuild.
   */
  resolve(key: string | null, namespaces: string[]): string | null {
    for (const namespace of namespaces) {
      const name = key === null ? namespace : `${namespace}-${escapeKey(key)}`;
      if (this.values.has(name)) return this.reference(name);
    }
    return null;
  }

  /** Like resolve, but returns the variable name rather than a var(). */
  resolveName(key: string, namespaces: string[]): string | null {
    for (const namespace of namespaces) {
      const name = `${namespace}-${escapeKey(key)}`;
      if (this.values.has(name)) return name;
    }
    return null;
  }

  /** A companion value such as `--text-lg--line-height`. */
  companion(name: string, suffix: string): string | null {
    const full = `${name}--${suffix}`;
    return this.values.has(full) ? this.reference(full) : null;
  }
}

/** Theme keys write `1.5` as `1\.5`. */
function escapeKey(key: string): string {
  return key.replaceAll(".", "\\.");
}

/**
 * Reads `@theme` blocks out of a stylesheet into a Theme, and returns the
 * stylesheet with those blocks removed. Small and forgiving on purpose: it
 * only has to understand custom properties and @keyframes.
 */
export function extractTheme(css: string, theme: Theme = new Theme()): { theme: Theme; rest: string } {
  // Comments and strings may mention @theme or hold stray braces.
  const rules = mask(css);
  let rest = "";
  let index = 0;

  while (index < css.length) {
    const start = nextTheme(rules, index);
    if (start === -1) {
      rest += css.slice(index);
      break;
    }
    rest += css.slice(index, start);
    const open = rules.indexOf("{", start);
    if (open === -1) throw new Error("@theme needs a { } block");
    const close = matchBrace(rules, open);
    readBlock(css.slice(open + 1, close), theme, /\binline\b/.test(rules.slice(start, open)));
    index = close + 1;
  }
  return { theme, rest };
}

/** Where the next `@theme` starts, or -1. `@themes` is another rule. */
function nextTheme(css: string, from: number): number {
  const offset = css.slice(from).search(/@theme(?![\w-])/);
  return offset === -1 ? -1 : from + offset;
}

export function matchBrace(css: string, open: number): number {
  let depth = 0;
  for (let index = open; index < css.length; index++) {
    const char = css[index];
    if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return index;
  }
  throw new Error("Unclosed { in the stylesheet");
}

export function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

export function readBlock(body: string, theme: Theme, inline = false): void {
  const css = stripComments(body);
  let index = 0;
  while (index < css.length) {
    const char = css[index];
    if (char === "@" && css.startsWith("@keyframes", index)) {
      const open = css.indexOf("{", index);
      const close = matchBrace(css, open);
      const name = css.slice(index + "@keyframes".length, open).trim();
      theme.keyframes.set(name, css.slice(index, close + 1));
      index = close + 1;
      continue;
    }
    if (char === "-" && css[index + 1] === "-") {
      const colon = css.indexOf(":", index);
      const name = css.slice(index, colon).trim();
      let depth = 0;
      let end = colon + 1;
      for (; end < css.length; end++) {
        const c = css[end];
        if (c === "(") depth++;
        else if (c === ")") depth--;
        else if ((c === ";" || c === "}") && depth === 0) break;
      }
      const value = css
        .slice(colon + 1, end)
        .trim()
        .replace(/\s+/g, " ");
      // `--color-*: initial` clears a namespace.
      if (name.endsWith("-*") && value === "initial") {
        const prefix = name.slice(0, -1);
        for (const key of [...theme.values.keys()]) if (key.startsWith(prefix)) theme.values.delete(key);
      } else {
        theme.set(name, value, inline);
      }
      index = end + 1;
      continue;
    }
    index++;
  }
}
