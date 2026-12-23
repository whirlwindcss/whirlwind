import { segment } from "../candidate";
import type { Compiler } from "../compile";
import { expandGroup } from "../group";
import { mask } from "../mask";
import { type ClassList, classLists, HOLE } from "./class-lists";
import { between } from "./code";
import { hint } from "./hints";
import { advise } from "./rules";

export type Problem = {
  line: number;
  column: number;
  /** Errors are classes that do nothing. Warnings work, but could be better. */
  level: "error" | "warning";
  rule: string;
  message: string;
};

/** Markers that only other classes and scripts read. */
const MARKER = /^(?:(?:group|peer)(?:\/.+)?|not-prose|dark|js-.+)$/;
const WHOLE_NAMES = "is put together from pieces, so its CSS is never made. Write whole class names.";

/** Class names a stylesheet, or a `<style>` block, gives rules to. */
export function definedClasses(css: string): Set<string> {
  const names = mask(css).matchAll(/\.((?:[a-zA-Z_-]|\\.)(?:[\w-]|\\.)*)/g);
  return new Set([...names].map((match) => match[1].replaceAll("\\", "")));
}

const styleBlocks = (source: string) =>
  between(source, "<style", "</style>")
    .map(({ start, end }) => source.slice(source.indexOf(">", start) + 1, end - "</style>".length))
    .join("\n");

/** Nothing this long is a class. It is data, or a file that was minified. */
const MAX_NAME = 500;

/** Things people reach with the Tab key. Text fields are left out, because their wrapper often shows the focus. */
const CONTROLS = /^(?:a|button|summary|select|Link|Button)$/;
const FOCUS_STYLE = /focus[\w-]*:[\w-:([]*(?:ring|border|bg|shadow|underline|outline-(?!none|hidden))/;
/** How far around a class list to look. An element's classes are often split over several strings. */
const NEARBY = 1000;

/** Whether the classes at `index` are on a control that shows no focus style of its own. */
function needsRing(source: string, index: number): boolean {
  const before = source.slice(Math.max(0, index - NEARBY), index);
  const tag = /<([A-Za-z][\w.-]*)(?=\s)[^<]*$/.exec(before);
  if (!tag || !CONTROLS.test(tag[1])) return false;
  const rest = source.slice(index, index + NEARBY).split("<")[0];
  return !FOCUS_STYLE.test(before.slice(tag.index) + rest);
}

/** Checks every class list in a file. `isOwn` answers for classes the project defines itself. */
export function lint(source: string, compiler: Compiler, isOwn: (name: string) => boolean = () => false): Problem[] {
  const local = definedClasses(styleBlocks(source));
  const place = locator(source);
  const problems: Problem[] = [];
  for (const list of classLists(source)) {
    const names = [...list.text.matchAll(/\S+/g)]
      .map((match) => ({ name: match[0], index: list.index + match.index }))
      .filter(({ name }) => name.length <= MAX_NAME);
    const working: typeof names = [];
    for (const { name, index } of names) {
      const found = unknown(name, list, compiler, (own) => local.has(own) || isOwn(own));
      if (found) problems.push({ ...place(index), ...found });
      else if (!name.includes(HOLE)) working.push({ name, index });
    }
    const members = working.flatMap(({ name, index }) => (expandGroup(name) ?? [name]).map((member) => ({ name: member, index })));
    for (const { rule, name, message } of advise(
      members.map((member) => member.name),
      compiler,
      needsRing(source, list.index),
    )) {
      const index = members.find((member) => member.name === name)?.index ?? list.index;
      problems.push({ ...place(index), level: "warning", rule, message: `${name} ${message}` });
    }
  }
  return problems.sort((a, z) => a.line - z.line || a.column - z.column);
}

/** Why a name does nothing, or null when it works or is none of our business. */
function unknown(
  name: string,
  list: ClassList,
  compiler: Compiler,
  isOwn: (name: string) => boolean,
): Omit<Problem, "line" | "column"> | null {
  if (name.includes(HOLE)) {
    const pieces = name.split(new RegExp(`${HOLE}+`)).filter(Boolean);
    // `p-4${extra}` may add a space of its own. A dash beside the gap means one name is being built.
    if (!pieces.some((piece) => /^-|[-:[/]$/.test(piece))) return null;
    return { level: "error", rule: "built-name", message: `${name.replace(new RegExp(`${HOLE}+`, "g"), "…")} ${WHOLE_NAMES}` };
  }
  if (compiler.knows(name) || isOwn(name) || MARKER.test(name)) return null;
  // In code a lone word is as likely to be a prop value, like size: "large".
  if (list.inCode && (/^[\w.]+$/.test(name) || !/^[a-z@*![-]/.test(name))) return null;
  const members = expandGroup(name);
  if (members !== null) {
    const [message = `${name}: not a class`] = compiler.check(name);
    return { level: "error", rule: "unknown-class", message };
  }
  return { level: "error", rule: "unknown-class", message: `${name} is not a class.${advice(name, compiler)}` };
}

const THEME_COLOR = /-(?:page|surface|raised|ink|muted|line|link|primary|accent|success|warning|danger|on-[a-z]+)(?:\/.+)?$/;
const COMPONENT =
  /^(?:btn|card|input|badge|skeleton|dialog|menu|tooltip|accordion|toast|tabs|switch|drawer|select|progress|checkbox|radio|slider|file-input|field)(?:-(?:primary|danger|ghost|sm|lg|success|warning|start|bottom))?$/;

function advice(name: string, compiler: Compiler): string {
  const parts = segment(name, ":");
  const base = parts.pop() ?? "";
  const prefix = parts.length ? `${parts.join(":")}:` : "";
  const written = (names: string) =>
    names
      .split(" ")
      .map((one) => prefix + one)
      .join(" ");
  if (compiler.themes.names.length === 0 && THEME_COLOR.test(base))
    return " It needs a theme. Add @themes light, dark; to your stylesheet.";
  if (compiler.utilities.components.size === 0 && COMPONENT.test(base)) {
    return ' It is a component. Add @import "@whirlwindcss/core/components"; to your stylesheet.';
  }
  const known = hint(base, (option) => compiler.knows(prefix + option));
  if (known) return "advice" in known ? ` ${known.advice}` : ` Use ${written(known.instead)}.`;
  const close = compiler.suggest(name);
  return close ? ` Did you mean ${close}?` : "";
}

/** Turns an offset into a line and column, both counted from 1. */
function locator(source: string): (index: number) => { line: number; column: number } {
  const starts = [0, ...[...source.matchAll(/\n/g)].map((match) => match.index + 1)];
  return (index) => {
    let line = starts.findIndex((start) => start > index);
    if (line === -1) line = starts.length;
    return { line, column: index - starts[line - 1] + 1 };
  };
}
