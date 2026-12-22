import type { Candidate } from "../candidate";
import { atRule, decl, type Node, print } from "../css";

/**
 * The utility catalog. Output is kept identical to Tailwind CSS v4 wherever
 * Tailwind defines the class, so swapping engines changes nothing.
 */

export type Functional = Extract<Candidate, { kind: "functional" }>;
export type Output = Node[];
export type Handler = (candidate: Functional) => Output | null;

export class Utilities {
  private readonly statics = new Map<string, () => Output>();
  private readonly functionals = new Map<string, Handler[]>();
  /** Custom properties registered with @property when a utility uses them. */
  readonly properties = new Map<string, { syntax: string; initial?: string }>();

  /** Ready-made classes such as `btn`. They sort ahead of everything else, so any other class wins. */
  readonly components = new Set<string>();

  /** Names Tailwind does not have. A project that comes from Tailwind may use one for something else. */
  readonly additions = new Set<string>();

  static(name: string, build: () => Output): void {
    this.statics.set(name, build);
  }

  /** Adds to a class with a fixed name, or makes a new one. */
  extend(name: string, build: () => Output): void {
    const before = this.statics.get(name);
    this.statics.set(name, () => [...(before?.() ?? []), ...build()]);
  }

  /** Adds to every class that starts with `root`. Where both make rules, the class gets both. */
  extendFunctional(root: string, build: Handler): void {
    const before = this.functionals.get(root) ?? [];
    this.functionals.set(root, [
      (candidate) => {
        const first = firstOf(before, candidate) ?? [];
        const written = new Set(first.map((node) => print([node])));
        const own = (build(candidate) ?? []).filter((node) => !written.has(print([node])));
        return first.length || own.length ? [...first, ...own] : null;
      },
    ]);
  }

  functional(root: string, handler: Handler): void {
    const list = this.functionals.get(root) ?? [];
    list.push(handler);
    this.functionals.set(root, list);
  }

  property(name: string, syntax = "*", initial?: string): void {
    this.properties.set(name, { syntax, initial });
  }

  hasStatic(name: string): boolean {
    return this.statics.has(name);
  }

  hasFunctional(root: string): boolean {
    return this.functionals.has(root);
  }

  /** Every static class name and functional root, for suggestions. */
  names(): { statics: string[]; roots: string[] } {
    return { statics: [...this.statics.keys()], roots: [...this.functionals.keys()] };
  }

  build(candidate: Candidate): Output | null {
    if (candidate.kind === "static") return this.statics.get(candidate.root)?.() ?? null;
    if (candidate.kind === "arbitrary") return [decl(candidate.property, candidate.value)];
    return firstOf(this.functionals.get(candidate.root) ?? [], candidate);
  }
}

function firstOf(handlers: Handler[], candidate: Functional): Output | null {
  for (const handler of handlers) {
    const out = handler(candidate);
    if (out) return out;
  }
  return null;
}

/** Registered @property declarations, printed the way Tailwind prints them. */
export function propertyRules(names: Iterable<string>, utilities: Utilities): Node[] {
  const out: Node[] = [];
  for (const name of names) {
    const info = utilities.properties.get(name);
    if (!info) continue;
    const nodes: Node[] = [decl("syntax", `"${info.syntax}"`), decl("inherits", "false")];
    if (info.initial !== undefined) nodes.push(decl("initial-value", info.initial));
    out.push(atRule("property", name, nodes));
  }
  return out;
}
