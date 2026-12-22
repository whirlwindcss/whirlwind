import { blankComments, codeEnd, readCode, skipTemplate } from "./code";

/** A run of class names as written in a source file, and where it starts. */
export type ClassList = {
  text: string;
  index: number;
  /** Written inside code, where a lone word may be a prop value and not a class. */
  inCode: boolean;
};

/** Stands in for `${…}`, `{{…}}` and other code inside a class list. Never part of a real class. */
export const HOLE = "\u0000";

const ATTRIBUTE = /(?<![\w$[-])(:|v-bind:|x-bind:)?(class|className|class:list|[a-z]\w*ClassName)(\s*=\s*)(["'`{])/g;
const CALL = /(?<![\w$.])(cn|cx|clsx|cva|tv|twMerge|twJoin|classNames|classnames)\s*\(/g;
/** Helpers whose objects hold classes as values and names of options as keys. */
const VARIANTS = /^(?:cva|tv)$/;
/** `'<a class="' + name + '">'`: the part between the quotes is code. */
const JOINED = /(['"`])\s*\+[\s\S]*?\+\s*\1/g;
/** `/class="([^"]*)"/` looks for classes and holds none. No class starts with a bracket like these. */
const PATTERN = /^\((?:\[|\.[*+]|\?|\\)/;
/** A file with this many brackets that never close is broken, or not code at all. */
const MAX_UNCLOSED = 50;

/** Every class list in `source`: class attributes, and the strings given to helpers such as `cn()`. */
export function classLists(source: string): ClassList[] {
  const text = blankComments(source);
  const found = new Map<number, ClassList>();
  let unclosed = 0;
  const addCode = (open: number, end: number | null, hasVariants: boolean) => {
    if (end === null) unclosed++;
    else for (const { from, to, isTemplate } of readCode(text, open, end, hasVariants)) addOnce(codeList(text, from, to, isTemplate));
  };
  const addOnce = (list: ClassList) => {
    if (!found.has(list.index)) found.set(list.index, list);
  };

  for (const match of text.matchAll(ATTRIBUTE)) {
    if (unclosed > MAX_UNCLOSED) break;
    if (isNote(text, match.index)) continue;
    const [all, bound, , equals, quote] = match;
    const open = match.index + all.length - 1;
    if (quote === "{") addCode(open, codeEnd(text, open), false);
    // In Vue, `:class="…"` holds code. Anywhere else the quotes hold the classes themselves.
    else if (bound) addCode(open, orNull(text.indexOf(quote, open + 1)), false);
    else {
      const list = attribute(text, open, quote);
      unclosed += list?.unclosed ?? 1;
      if (list && !PATTERN.test(list.text))
        addOnce({
          text: list.text,
          index: list.index,
          inCode: equals !== "=" || /(?:\.|\b(?:const|let|var)\s+)$/.test(text.slice(Math.max(0, match.index - 10), match.index)),
        });
    }
  }
  for (const match of text.matchAll(CALL)) {
    if (unclosed > MAX_UNCLOSED) break;
    if (isNote(text, match.index)) continue;
    const open = match.index + match[0].length - 1;
    addCode(open, codeEnd(text, open), VARIANTS.test(match[1]));
  }
  return [...found.values()].sort((a, z) => a.index - z.index);
}

const orNull = (index: number): number | null => (index === -1 ? null : index);

/** Whether the line up to `index` is a comment. */
const isNote = (text: string, index: number): boolean => {
  const start = text.lastIndexOf("\n", index - 1) + 1;
  return /^\s*(?:\/\/|\/?\*)/.test(text.slice(start, Math.min(index, start + 200)));
};

/** Reads a quoted attribute, jumping over code from a template language, which may hold the same quote. */
function attribute(text: string, open: number, quote: string): (Omit<ClassList, "inCode"> & { unclosed: number }) | null {
  let out = "";
  let unclosed = 0;
  for (let index = open + 1; index < text.length; ) {
    if (text[index] === quote) return { text: out.replace(JOINED, (match) => HOLE.repeat(match.length)), index: open + 1, unclosed };
    const code = unclosed > MAX_UNCLOSED || !/[{<$]/.test(text[index]) ? null : skipTemplate(text, index);
    if (code) {
      // `{% if %}` prints nothing, so what follows it starts a name. `{{ x }}` may print half of one.
      out += (code.prints ? HOLE : " ").repeat(code.end - index);
      index = code.end;
    } else {
      if (text[index] === "{") unclosed++;
      out += text[index++];
    }
  }
  return null;
}

/** A string in code, with the `${…}` parts of a template blanked out. */
function codeList(text: string, from: number, to: number, isTemplate: boolean): ClassList {
  let out = "";
  let index = from;
  while (isTemplate && index < to) {
    const start = text.indexOf("${", index);
    if (start === -1 || start >= to) break;
    const end = (codeEnd(text, start + 1) ?? to - 1) + 1;
    out += text.slice(index, start) + HOLE.repeat(end - start);
    index = end;
  }
  return { text: out + text.slice(index, to), index: from, inCode: true };
}
