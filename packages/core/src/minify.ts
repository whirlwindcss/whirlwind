/**
 * A small, safe minifier for the CSS Whirlwind prints: drops comments and
 * the whitespace around punctuation, never touching strings.
 */
export function minify(css: string): string {
  let out = "";
  let index = 0;
  while (index < css.length) {
    const char = css[index];
    if (char === '"' || char === "'") {
      const end = css.indexOf(char, index + 1);
      out += css.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    if (char === "/" && css[index + 1] === "*") {
      // Keep /*! licence */ comments.
      const end = css.indexOf("*/", index + 2) + 2;
      if (css[index + 2] === "!") out += css.slice(index, end);
      index = end;
      continue;
    }
    if (/\s/.test(char)) {
      while (/\s/.test(css[index + 1] ?? "")) index++;
      const prev = out.at(-1) ?? "";
      const next = css[index + 1] ?? "";
      if (prev && !"{};,>".includes(prev) && !"{};,>".includes(next) && next !== "}") out += " ";
      index++;
      continue;
    }
    out += char;
    index++;
  }
  return out.replace(/;}/g, "}");
}
