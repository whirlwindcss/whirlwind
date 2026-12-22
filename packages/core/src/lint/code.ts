/** Reads just enough JavaScript to find strings, without a parser. */

const CLOSERS: Record<string, string> = { "{": "}", "(": ")", "[": "]" };
/** No class list is this long. Past it, a bracket was never closed. */
const MAX_CODE = 10_000;
/** How far back to look at what comes before a string or a bracket. */
const REACH = 60;

/** Calls `use` with everything between two markers. Stops at the first one that never closes. */
export function between(text: string, open: string, close: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (let start = text.indexOf(open); start !== -1; ) {
    const end = text.indexOf(close, start + open.length);
    if (end === -1) break;
    out.push({ start, end: end + close.length });
    start = text.indexOf(open, end + close.length);
  }
  return out;
}

/** The text with HTML comments blanked out, so every offset stays the same. */
export function blankComments(text: string): string {
  let out = "";
  let index = 0;
  for (const { start, end } of between(text, "<!--", "-->")) {
    out += text.slice(index, start) + text.slice(start, end).replace(/[^\n]/g, " ");
    index = end;
  }
  return out + text.slice(index);
}

const TAGS: Array<[open: string, close: string, prints: RegExp]> = [
  ["{{", "}}", /^/],
  ["{%", "%}", /^(?!)/],
  ["<%", "%>", /^<%[=-]/],
  ["<?", "?>", /^<\?=|\becho\b/],
];

/** Code from a template language that starts at `index`. */
export function skipTemplate(text: string, index: number): { end: number; prints: boolean } | null {
  for (const [open, close, prints] of TAGS) {
    if (!text.startsWith(open, index)) continue;
    const end = text.slice(index, index + MAX_CODE).indexOf(close, open.length);
    if (end !== -1) return { end: index + end + close.length, prints: prints.test(text.slice(index, index + end)) };
  }
  const brace = text[index] === "{" ? index : text.startsWith("${", index) ? index + 1 : -1;
  const end = brace === -1 ? null : codeEnd(text, brace);
  return end === null ? null : { end: end + 1, prints: true };
}

/** Just past the comment that starts at `index`, or `index` itself. */
function afterComment(text: string, index: number): number {
  if (text[index] !== "/") return index;
  const close = text[index + 1] === "/" ? "\n" : text[index + 1] === "*" ? "*/" : null;
  if (!close) return index;
  const end = text.indexOf(close, index + 2);
  return end === -1 ? text.length : end + close.length;
}

/** Just past the string that starts at `index`, or null when it never closes. */
function afterString(text: string, start: number, limit: number): number | null {
  const quote = text[start];
  for (let index = start + 1; index < limit; index++) {
    const char = text[index];
    if (char === "\\") index++;
    else if (char === quote) return index + 1;
    else if (char === "\n" && quote !== "`") return null;
    else if (quote === "`" && char === "$" && text[index + 1] === "{") {
      const end = codeEnd(text, index + 1, limit);
      if (end === null) return null;
      index = end;
    }
  }
  return null;
}

const isQuote = (char: string) => char === '"' || char === "'" || char === "`";

/** Where the bracket at `open` closes, skipping strings and comments. Null when it never does. */
export function codeEnd(text: string, open: number, limit = Math.min(text.length, open + MAX_CODE)): number | null {
  const stack = [CLOSERS[text[open]]];
  for (let index = open + 1; index < limit; index++) {
    const char = text[index];
    const next = afterComment(text, index);
    if (next > index) index = next - 1;
    else if (isQuote(char)) {
      const end = afterString(text, index, limit);
      if (end === null) return null;
      index = end - 1;
    } else if (CLOSERS[char]) stack.push(CLOSERS[char]);
    else if (char === stack.at(-1)) {
      stack.pop();
      if (stack.length === 0) return index;
    }
  }
  return null;
}

type Found = { from: number; to: number; isTemplate: boolean };
/** An open bracket. `key` is the property whose value is being read, inside an object. */
type Frame = { bracket: string; isSkipped: boolean; key: string | null };

const WORDS_BEFORE_PAREN =
  /(?:^|[^\w$.])(?:return|typeof|void|in|of|case|if|await|cn|cx|clsx|cva|tv|twMerge|twJoin|classNames|classnames)\s*$/;
const PROPERTY = /(?:^|[{,])\s*(?:([\w$-]+)|"([^"]*)"|'([^']*)')\s*$/;
const COMPARED = /(?:[=!]=|\bcase|[\w$)\]]\s*\[)\s*$/;

/**
 * The strings between two brackets that could be class lists. Left out are ones
 * being compared or looked up, arguments of other functions, and object values
 * that say something else, like `size: "icon-sm"`.
 */
export function readCode(text: string, open: number, end: number, hasVariants: boolean): Found[] {
  const out: Found[] = [];
  const frames: Frame[] = [{ bracket: CLOSERS[text[open]] ? text[open] : "(", isSkipped: false, key: null }];
  /** The code just before `index`, with comments and strings left in. */
  const before = (index: number) => text.slice(Math.max(open + 1, index - REACH), index);
  for (let index = open + 1; index < end; index++) {
    const char = text[index];
    const top = frames[frames.length - 1];
    const next = afterComment(text, index);
    if (next > index) index = next - 1;
    else if (isQuote(char)) {
      const close = afterString(text, index, end);
      if (close === null) break;
      if (isClassList(frames, hasVariants, before(index), text.slice(close, close + REACH))) {
        out.push({ from: index + 1, to: close - 1, isTemplate: char === "`" });
      }
      if (char === "`" && !top.isSkipped) out.push(...insideTemplate(text, index + 1, close - 1, hasVariants));
      index = close - 1;
    } else if (CLOSERS[char]) {
      const isCall = char === "(" && /[\w$)\]]\s*$/.test(before(index)) && !WORDS_BEFORE_PAREN.test(before(index));
      frames.push({ bracket: char, isSkipped: top.isSkipped || isCall, key: null });
    } else if (frames.length > 1 && char === CLOSERS[top.bracket]) frames.pop();
    else if (top.bracket === "{" && char === ":") {
      const named = PROPERTY.exec(before(index)) ?? (/\]\s*$/.test(before(index)) ? ["", ""] : null);
      if (named) frames[frames.length - 1] = { ...top, key: named[1] ?? named[2] ?? named[3] ?? "" };
    } else if (top.bracket === "{" && char === ",") frames[frames.length - 1] = { ...top, key: null };
  }
  return out;
}

function isClassList(frames: Frame[], hasVariants: boolean, before: string, after: string): boolean {
  const top = frames[frames.length - 1];
  if (top.isSkipped || COMPARED.test(before) || /^\s*[=!]==?/.test(after)) return false;
  const keys = frames.flatMap((frame) => (frame.bracket === "{" && frame.key !== null ? [frame.key] : []));
  const holdsClasses = /^(?:class|className)$/.test(keys.at(-1) ?? "");
  if (!hasVariants) return keys.length === 0 || holdsClasses;
  if (top.bracket === "{" && top.key === null) return false;
  if (keys.includes("defaultVariants")) return false;
  return !keys.includes("compoundVariants") || holdsClasses;
}

function insideTemplate(text: string, from: number, to: number, hasVariants: boolean): Found[] {
  const out: Found[] = [];
  for (let start = text.indexOf("${", from); start !== -1 && start < to; ) {
    const end = codeEnd(text, start + 1);
    if (end === null) break;
    out.push(...readCode(text, start + 1, end, hasVariants));
    start = text.indexOf("${", end);
  }
  return out;
}
