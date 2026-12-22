import { atRule, type Node, rule } from "./css";
import { mask } from "./mask";
import { matchBrace, stripComments } from "./theme";

/** Reads the inside of a rule into nodes. Strings and parentheses may hold any character. */
export function parseCss(input: string): Node[] {
  const css = stripComments(input);
  const bare = maskParens(mask(css));
  const nodes: Node[] = [];
  let index = 0;
  while (index < css.length) {
    const end = nextOf(bare, index, ";{");
    const head = css.slice(index, end).trim();
    if (bare[end] === "{") {
      const close = matchBrace(bare, end);
      const body = parseCss(css.slice(end + 1, close));
      nodes.push(head.startsWith("@") ? atRuleOf(head, body) : rule(head.replace(/\s+/g, " "), body));
      index = close + 1;
      continue;
    }
    if (head.startsWith("@")) nodes.push(atRuleOf(head, []));
    else if (head) nodes.push(declOf(head));
    index = end + 1;
  }
  return nodes;
}

function atRuleOf(head: string, body: Node[]): Node {
  const [, name, params] = /^@([\w-]+)\s*([\s\S]*)$/.exec(head) ?? [];
  if (name === undefined) throw new Error(`Cannot read "${head}"`);
  return atRule(name, params.replace(/\s+/g, " "), body);
}

function declOf(text: string): Node {
  const colon = text.indexOf(":");
  if (colon === -1) throw new Error(`Cannot read "${text}", which is missing a colon`);
  const value = text
    .slice(colon + 1)
    .trim()
    .replace(/\s+/g, " ");
  const important = /\s*!\s*important$/i;
  return { kind: "decl", property: text.slice(0, colon).trim(), value: value.replace(important, ""), important: important.test(value) };
}

/** Blanks out everything inside parentheses, so `url(a;b)` holds no stray semicolon. */
function maskParens(css: string): string {
  let depth = 0;
  let out = "";
  for (const char of css) {
    if (char === ")") depth = Math.max(0, depth - 1);
    out += depth > 0 ? " ".repeat(char.length) : char;
    if (char === "(") depth++;
  }
  return out;
}

function nextOf(css: string, from: number, chars: string): number {
  for (let index = from; index < css.length; index++) if (chars.includes(css[index])) return index;
  return css.length;
}
