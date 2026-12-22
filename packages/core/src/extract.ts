/**
 * Every string in `source` that could be a class name. Over-collecting is
 * fine: the compiler drops anything it does not recognise, so the scanner
 * only has to never miss a real one.
 */
export function extractCandidates(source: string, into: Set<string> = new Set()): Set<string> {
  // Quotes, whitespace and markup end a class; brackets and parentheses don't.
  for (const token of source.split(/[\s"'`<{};\\]+/)) {
    if (token.length < 2 || token.length > 200) continue;
    add(token, into);
  }
  return into;
}

function add(token: string, into: Set<string>): void {
  if (!/[a-z0-9@*!\-[]/i.test(token[0])) {
    add(token.slice(1), into);
    return;
  }
  into.add(token);
  // `flex,` `p-4.` `hidden)` at the edge of prose or code.
  const trimmed = token.replace(/[,.;:)>=]+$/, "");
  if (trimmed !== token && trimmed.length > 1) into.add(trimmed);
  // `class:flex` in Svelte, `className=p-4` in odd templates.
  const eq = token.indexOf("=");
  if (eq > 0 && !token.includes("[")) add(token.slice(eq + 1), into);
}
