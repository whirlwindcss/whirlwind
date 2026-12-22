import { mask } from "../mask";

/** Something a person has to change, and where. */
export type ByHand = { line: number; what: string };
export type FileEdit = { after: string; byHand: ByHand[] };

/** Another import than the plain one, such as `tailwindcss/theme.css`. */
const TAILWIND_IMPORT = /@import\s+(["'])tailwindcss(\/[^"']*)?\1\s*([^;{}]*);/g;
const PLAIN = /^\/index(?:\.css)?$/;
const ONLY_SOURCE = /^source\([\s\S]*\)$/;
/** Rules that Whirlwind does not read, with what to do about each. */
const UNSUPPORTED: Array<[rule: RegExp, what: (written: string) => string]> = [
  [
    /@plugin\s+[^;{}]+/g,
    (written) =>
      /tailwindcss-animate/.test(written)
        ? 'JavaScript plugins do not work. Use tw-animate-css, which has the same classes: remove this and add @import "tw-animate-css";'
        : `JavaScript plugins do not work, so the classes from ${written.replace(/^@plugin\s+/, "").trim()} are not made.`,
  ],
  [/@config\s+[^;{}]+/g, () => "JavaScript config files are not read. Put these values in an @theme block."],
  [/@reference\s+[^;{}]+/g, () => "@apply only works in the stylesheet that imports Whirlwind, and in files it imports."],
  [/@theme\s+(?:[a-z()-]+\s+)*(?:static|reference|prefix\([^)]*\))[^{]*/g, () => "Only the inline option of @theme works."],
];

const lineOf = (text: string, index: number) => text.slice(0, index).split("\n").length;

/** Points a stylesheet at Whirlwind, and lists what in it has no counterpart. */
export function editStyles(css: string): FileEdit {
  const byHand: ByHand[] = [];
  const real = mask(css, { keepStrings: true });
  let after = "";
  let index = 0;
  for (const match of real.matchAll(TAILWIND_IMPORT)) {
    const [all, , path = "", options] = match;
    const line = lineOf(css, match.index);
    if (path && !PLAIN.test(path)) {
      byHand.push({
        line,
        what: 'Whirlwind has one import for all of Tailwind’s parts. Use @import "@whirlwindcss/core"; in place of them.',
      });
      continue;
    }
    if (options.trim() && !ONLY_SOURCE.test(options.trim())) {
      byHand.push({ line, what: `The option ${options.trim()} has no counterpart.` });
      continue;
    }
    after += `${css.slice(index, match.index)}@import "@whirlwindcss/core"${options.trim() ? ` ${options.trim()}` : ""};`;
    index = match.index + all.length;
  }
  return { after: after + css.slice(index), byHand: [...byHand, ...unsupported(css)].sort((a, z) => a.line - z.line) };
}

export function unsupported(css: string): ByHand[] {
  const real = mask(css, { keepStrings: true });
  return UNSUPPORTED.flatMap(([rule, what]) =>
    [...real.matchAll(rule)].map((match) => ({ line: lineOf(css, match.index), what: what(match[0]) })),
  );
}

/** Swaps the Vite and PostCSS plugins in a config file. */
export function editConfig(source: string): string {
  const name = /import\s+(\w+)\s+from\s+(["'])@tailwindcss\/vite\2/.exec(source)?.[1];
  const swapped = source.replace(/(["'])@tailwindcss\/(vite|postcss)\1/g, "$1@whirlwindcss/core/$2$1");
  // `tailwindcss()` would be a lie from here on. Any other name is the author's own.
  if (!name || !/^tailwind(?:css)?$/i.test(name) || /\bwhirlwind\b(?!css)/.test(source)) return swapped;
  return swapped
    .replace(new RegExp(`(import\\s+)${name}(\\s+from)`), "$1whirlwind$2")
    .replace(new RegExp(`(?<![\\w$."'/])${name}\\(`, "g"), "whirlwind(");
}

/** Swaps the command in package.json scripts. The words around it are the same. */
export function editScripts(text: string): string {
  return text.replace(/(["\s])(?:@tailwindcss\/cli(?:@[\w.^~-]+)?|tailwindcss)(?=\s+(?:-i|-o|--input|--output)\b)/g, "$1whirlwind");
}
