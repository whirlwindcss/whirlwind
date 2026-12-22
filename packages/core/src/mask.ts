const COMMENT_OR_STRING = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'/g;

/**
 * The stylesheet with comments blanked out, and strings too unless told
 * otherwise. Its length never changes, so an index found in the mask is good
 * in the original. Search the mask, slice the original.
 */
export function mask(css: string, { keepStrings = false } = {}): string {
  return css.replace(COMMENT_OR_STRING, (match) => (keepStrings && !match.startsWith("/*") ? match : " ".repeat(match.length)));
}

/** Replaces the first rule matching `pattern` that is real CSS, not part of a comment. */
export function replaceRule(css: string, pattern: RegExp, replacement: string): string {
  const match = pattern.exec(mask(css, { keepStrings: true }));
  return match ? css.slice(0, match.index) + replacement + css.slice(match.index + match[0].length) : css;
}
