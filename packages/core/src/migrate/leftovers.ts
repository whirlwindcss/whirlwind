import { mask } from "../mask";
import { type ByHand, lineOf, unsupported } from "./edit";

const IMPORT = /@import\s+(?:url\(\s*)?["']tailwindcss(?:\/[^"']*)?["']/g;
const SCRIPT_IMPORT = /(?<!@)(?:\bfrom|\bimport|\bimport\(|\brequire\()\s*["'](tailwindcss\/[^"']*|tailwindcss|@tailwindcss\/[\w-]+)["']/g;
const STYLES = /(?:^tailwindcss$|\.css$|^tailwindcss\/(?:index|theme|preflight|utilities)$)/;

/** What still names Tailwind in a source file. These files are never changed, since they can hold anything. */
export function leftovers(source: string, isStyles = false): ByHand[] {
  const styles = isStyles ? source : styleText(source);
  const imports = [...mask(styles, { keepStrings: true }).matchAll(IMPORT)].map(
    ({ index }): ByHand => ({ line: lineOf(source, index), isBlocking: true, what: 'Change this to @import "@whirlwindcss/core";' }),
  );
  const scripts = [...source.matchAll(SCRIPT_IMPORT)].map(
    ({ index, 1: name }): ByHand => ({ line: lineOf(source, index), what: `This uses ${name}. ${adviceFor(name)}` }),
  );
  return [...imports, ...unsupported(styles), ...scripts].sort((a, z) => a.line - z.line);
}

function adviceFor(name: string): string {
  if (/^@tailwindcss\/(?:vite|postcss|turbopack)$/.test(name))
    return `If it runs your build, change it to ${name.replace("@tailwindcss", "@whirlwindcss/core")}.`;
  if (STYLES.test(name)) return "Import a stylesheet of your own instead, with Whirlwind in it.";
  return "Whirlwind has nothing like it.";
}

/** Everything outside <style> blocks blanked out, so line numbers stay right. */
function styleText(source: string): string {
  let out = "";
  let index = 0;
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  for (const match of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const start = match.index + match[0].indexOf(">") + 1;
    out += blank(source.slice(index, start)) + match[1];
    index = start + match[1].length;
  }
  return out + blank(source.slice(index));
}
