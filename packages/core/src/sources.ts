import { mask } from "./mask";

/** What a stylesheet says about where class names come from. Paths are as written, relative to the stylesheet. */
export type Sources = {
  /** The folder to read in place of the project. Null when nothing is said, false for `source(none)`. */
  base: string | null | false;
  include: string[];
  exclude: string[];
  /** Classes to make whether or not a file uses them. */
  always: string[];
  never: string[];
};

const TEXT = `(?:"([^"]*)"|'([^']*)')`;
const OPTION = new RegExp(`(@import\\s+["']@whirlwindcss/core["']\\s+)source\\(\\s*(?:none|${TEXT})\\s*\\)`);
const LINE = /@source(?![\w-])([^;{}]*)(?:;|(?=\})|$)/g;
const BARE_OPTION = /@import\s+["']@whirlwindcss\/core["']\s+source\(\s*([^)]*?)\s*\)/;
const RULE = new RegExp(`^\\s*(not\\s+)?(?:(inline)\\(\\s*${TEXT}\\s*\\)|${TEXT})\\s*$`);
const MAX_EXPANSIONS = 10_000;

/** Takes `@source` rules, and `source()` on the import, out of a stylesheet. */
export function extractSources(css: string): { rest: string; sources: Sources } {
  const sources: Sources = { base: null, include: [], exclude: [], always: [], never: [] };
  const option = OPTION.exec(mask(css, { keepStrings: true }));
  let text = css;
  const unread = option ? null : BARE_OPTION.exec(mask(css, { keepStrings: true }));
  if (unread) throw new Error(`source(${unread[1]}): put the path in quotes, like source("${unread[1].replace(/["']/g, "") || "../src"}")`);
  if (option) {
    sources.base = option[2] ?? option[3] ?? false;
    text = css.slice(0, option.index) + option[1].trimEnd() + css.slice(option.index + option[0].length);
  }
  let rest = "";
  let index = 0;
  const readable = mask(text, { keepStrings: true });
  for (const match of mask(text).matchAll(LINE)) {
    const start = match.index + "@source".length;
    const written = readable.slice(start, start + match[1].length).trim();
    const rule = RULE.exec(written);
    if (!rule) {
      throw new Error(`@source ${written}: put the path in quotes, like @source "${/[^\s"'();]+/.exec(written)?.[0] ?? "../ui"}";`);
    }
    const [, not, inline] = rule;
    const value = rule[3] ?? rule[4] ?? rule[5] ?? rule[6] ?? "";
    if (inline) (not ? sources.never : sources.always).push(...value.split(/\s+/).filter(Boolean).flatMap(expandBraces));
    else (not ? sources.exclude : sources.include).push(value);
    rest += text.slice(index, match.index);
    index = match.index + match[0].length;
  }
  return { rest: rest + text.slice(index), sources };
}

/** `p-{1,2}` and `bg-red-{100..900..100}`, written out in full. */
export function expandBraces(pattern: string): string[] {
  const open = pattern.indexOf("{");
  if (open === -1) return [pattern];
  const { parts, end } = readBraces(pattern, open);
  const middle = parts.length === 1 ? range(parts[0]) : parts.flatMap(expandBraces);
  const after = expandBraces(pattern.slice(end + 1));
  if (middle.length * after.length > MAX_EXPANSIONS) throw tooMany(pattern);
  return middle.flatMap((item) => after.map((tail) => pattern.slice(0, open) + item + tail));
}

const tooMany = (pattern: string) => new Error(`@source ${pattern}: makes too many names, over ${MAX_EXPANSIONS}`);

/** The parts between commas in the braces that open at `open`. */
function readBraces(pattern: string, open: number): { parts: string[]; end: number } {
  const parts: string[] = [];
  let depth = 0;
  let from = open + 1;
  for (let at = open; at < pattern.length; at++) {
    const char = pattern[at];
    if (char === "{") depth++;
    else if (char === "}") depth--;
    if ((char === "," && depth === 1) || depth === 0) {
      parts.push(pattern.slice(from, at));
      from = at + 1;
    }
    if (depth === 0) return { parts, end: at };
  }
  throw new Error(`@source ${pattern}: is missing a closing }`);
}

/** `1..5` or `100..900..100`. Anything else in braces of its own is just itself. */
function range(text: string): string[] {
  const match = /^(-?\d+)\.\.(-?\d+)(?:\.\.(-?\d+))?$/.exec(text);
  if (!match) return expandBraces(text);
  const [from, to] = [Number(match[1]), Number(match[2])];
  const step = Math.abs(Number(match[3] ?? 1));
  if (step === 0) throw new Error(`@source {${text}}: the step cannot be 0`);
  const count = Math.floor(Math.abs(to - from) / step) + 1;
  if (count > MAX_EXPANSIONS) throw tooMany(`{${text}}`);
  const width = /^-?0\d/.test(match[1]) ? match[1].length : 0;
  return Array.from({ length: count }, (_, index) => String(from + (to < from ? -step : step) * index).padStart(width, "0"));
}
