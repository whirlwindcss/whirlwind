import { type ByHand, type FileEdit, lineOf } from "./edit";

/** Swaps the Vite, PostCSS and Turbopack plugins in a config file. */
export function editConfig(source: string): string {
  const swapped = source.replace(/(["'])@tailwindcss\/(vite|postcss|turbopack)\1/g, "$1@whirlwindcss/core/$2$1");
  const name = /import\s+(tailwind(?:css)?)\s+from\s+(["'])@tailwindcss\/vite\2/i.exec(source)?.[1];
  if (!name || /\bwhirlwind\b(?!css)/.test(source)) return swapped;
  // The old name would be a lie. It changes only where it is plain what it is: once imported, once called.
  const uses = [...swapped.matchAll(new RegExp(`(?<![\\w$])${name}(?![\\w$])`, "g"))].filter(
    ({ index }) => !/[@/]$/.test(swapped.slice(0, index)),
  );
  const [imported, called] = uses;
  if (uses.length !== 2 || swapped[called.index + name.length] !== "(") return swapped;
  const between = swapped.slice(imported.index + name.length, called.index);
  return `${swapped.slice(0, imported.index)}whirlwind${between}whirlwind${swapped.slice(called.index + name.length)}`;
}

type Manifest = { scripts?: unknown };

/** Swaps the command in the scripts of a package.json, and the PostCSS plugin set up there. The packages stay for now. */
export function editManifest(text: string, json: Manifest): FileEdit {
  const byHand: ByHand[] = [];
  const postcss = topLevel(text, "postcss");
  let after = postcss
    ? replaceIn(text, postcss, (part) => part.replaceAll('"@tailwindcss/postcss"', '"@whirlwindcss/core/postcss"'))
    : text;
  const scripts = typeof json.scripts === "object" && json.scripts !== null ? Object.entries(json.scripts) : [];
  for (const [name, script] of scripts) {
    if (typeof script !== "string" || !NAMES.test(script)) continue;
    const changed = editScript(script);
    const place = topLevel(after, "scripts");
    const written = JSON.stringify(script);
    if (changed !== null && place && after.slice(...place).includes(written)) {
      after = replaceIn(after, place, (part) => part.replace(written, () => JSON.stringify(changed)));
      continue;
    }
    const line = lineOf(text, Math.max(0, text.indexOf(`"${name}"`, topLevel(text, "scripts")?.[0])));
    byHand.push({
      line,
      isBlocking: true,
      what: `Change the script "${name}" to run whirlwind. It takes -i, -o, --watch, --minify and --cwd.`,
    });
  }
  return { after, byHand };
}

const START = String.raw`(?:^|&&|\|\||[;|&(]|["'])\s*(?:[A-Z_]+=\S+\s+|cross-env\s+)*`;
/** `npx` and the like fetch a package by its own name. Alone, or after `exec`, the word is the installed command. */
const FETCH = String.raw`(?:npx|bunx|pnpx|pnpm\s+dlx|yarn\s+dlx|npm\s+exec)\s+(?:-\S+\s+)*`;
const LOCAL = String.raw`(?:(?:pnpm|yarn|bun)(?:\s+(?:exec|run))?\s+)?`;
const NAME = String.raw`(?:@tailwindcss\/cli(?:@[^\s"']+)?|tailwindcss)(?=\s|$)`;
const COMMAND = new RegExp(`(${START})(${FETCH}|${LOCAL})${NAME}([^;&|"']*)`, "g");
const NAMES = new RegExp(`(?:${START}(?:${FETCH}|${LOCAL})|\\s)@?tailwindcss(?:\\/cli\\S*)?\\s+-|@tailwindcss\\/cli`);
const FLAG = /^(?:-[iowm]|--(?:input|output|cwd)(?:=.*)?|--(?:watch|minify))$/;

/** The script with our command in it, or null when part of it cannot be changed. */
function editScript(script: string): string | null {
  let isKnown = true;
  const changed = script.replace(COMMAND, (_all, start: string, runner: string, options: string) => {
    if (options.split(/\s+/).some((word) => word.startsWith("-") && !FLAG.test(word))) isKnown = false;
    const isFetched = new RegExp(`^${FETCH}$`).test(runner);
    return `${start}${runner}${isFetched ? "@whirlwindcss/core" : "whirlwind"}${options}`;
  });
  return isKnown && !NAMES.test(changed) && changed !== script ? changed : null;
}

type Span = [from: number, to: number];

const replaceIn = (text: string, [from, to]: Span, change: (part: string) => string) =>
  text.slice(0, from) + change(text.slice(from, to)) + text.slice(to);

/** Where the value of a key in the outermost object is. The text is known to be good JSON. */
function topLevel(text: string, key: string): Span | null {
  let depth = 0;
  let from = -1;
  for (const { 0: token, index } of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\],]/g)) {
    if (from !== -1 && ((depth === 1 && token === ",") || (depth === 1 && token === "}"))) return [from, index];
    if (depth === 1 && from === -1 && token === JSON.stringify(key) && /^\s*:/.test(text.slice(index + token.length)))
      from = index + token.length;
    if (token === "{" || token === "[") depth++;
    if (token === "}" || token === "]") depth--;
  }
  return null;
}
