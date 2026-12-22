import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { mask } from "./mask";
import { packageCss } from "./package-css";

/** An `@import` with its quoted or `url()` target, and whatever follows it. */
const IMPORT = /@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)|"([^"]*)"|'([^']*)')([^;{}]*);/g;
const URL = /url\(\s*(["']?)([^"')\s][^"')]*?)\1\s*\)/g;
/** Not a path on disk: `https:`, `data:`, `//host`, `/public`, `#id`, `var()`. */
const ELSEWHERE = /^(?:[a-z][\w+.-]*:|[/#]|var\()/i;
/** Tailwind's own words after an import, which say nothing a browser would understand. */
const TAILWIND_OPTION = /^(?:source|theme|prefix|reference|important)\b/;

/**
 * Writes the contents of a stylesheet's own imports in their place, so classes,
 * themes and `@apply` work across files. `onFile` hears about every file before
 * it is read, so a missing one can be watched for.
 */
export function inlineImports(css: string, file: string, onFile: (path: string) => void = () => {}): string {
  const root = dirname(resolve(file));
  const read = (source: string, path: string, parents: string[]): string => {
    const folder = dirname(path);
    const real = mask(source);
    let out = "";
    let index = 0;
    for (const match of mask(source, { keepStrings: true }).matchAll(IMPORT)) {
      const written = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5]).trim();
      const conditions = match[6].trim();
      const inString = !real.startsWith("@import", match.index);
      if (inString || TAILWIND_OPTION.test(conditions)) continue;
      const target = isOwn(written, folder) ? resolve(folder, written) : packageCss(written, folder);
      if (!target) continue;
      out += rebase(source.slice(index, match.index), folder, root);
      index = match.index + match[0].length;
      // A file that imports itself, through others or not, is already on its way in.
      if (parents.includes(target)) continue;
      onFile(target);
      out += wrap(read(load(target, written, path), target, [...parents, target]), conditions);
    }
    return out + rebase(source.slice(index), folder, root);
  };
  return read(css, resolve(file), [resolve(file)]);
}

/** `./a.css` always means a file here. `a.css` may be a package, so it has to exist. */
function isOwn(written: string, folder: string): boolean {
  if (!written.endsWith(".css") || ELSEWHERE.test(written)) return false;
  return /^\.{1,2}\//.test(written) || existsSync(resolve(folder, written));
}

function load(target: string, written: string, from: string): string {
  try {
    return readFileSync(target, "utf8").replace(/^\uFEFF/, "");
  } catch {
    throw new Error(`@import: cannot read ${written}, imported in ${from}`);
  }
}

/** `layer(x) supports(y) screen` after an import, written as blocks around the file. */
function wrap(css: string, conditions: string): string {
  const [, layer, layerName, rest] = /^(layer(?:\(\s*([\w.-]+)\s*\)|(?![\w(-])))?\s*([\s\S]*)$/.exec(conditions) ?? [];
  const [, supports, media] = /^(?:supports(\((?:[^()]|\([^()]*\))*\)))?\s*([\s\S]*)$/.exec(rest ?? "") ?? [];
  const blocks = [
    ...(media ? [`@media ${media}`] : []),
    ...(supports ? [`@supports ${supports}`] : []),
    ...(layer ? [`@layer ${layerName ?? ""}`.trim()] : []),
  ];
  return blocks.reduceRight((inner, block) => `${block} {\n${inner}\n}`, css);
}

const SOURCE_PATH = /(@source\s+(?:not\s+)?|\bsource\(\s*)(["'])([^"']*)\2/g;

/** `@source` paths start from the file they are written in too. */
function rebaseSources(css: string, real: string, folder: string, root: string): string {
  return css.replace(SOURCE_PATH, (match, before: string, quote: string, path: string, at: number) =>
    real[at] === " " ? match : `${before}${quote}${relative(root, resolve(folder, path)).replaceAll("\\", "/") || "."}${quote}`,
  );
}

/** Images and fonts named in an imported file are found from that file, so their paths change with it. */
function rebase(css: string, folder: string, root: string): string {
  if (folder === root) return css;
  const moved = rebaseSources(css, mask(css), folder, root);
  const real = mask(moved);
  return moved.replace(URL, (match, quote: string, url: string, at: number) => {
    if (!real.startsWith("url(", at) || ELSEWHERE.test(url)) return match;
    const target = resolve(folder, url);
    // `img/a.png` can also be an alias from the Vite config, so it has to exist.
    if (!url.startsWith(".") && !existsSync(target.replace(/[?#].*$/, ""))) return match;
    const path = relative(root, target).replaceAll("\\", "/");
    return `url(${quote}${path.startsWith(".") ? path : `./${path}`}${quote})`;
  });
}
