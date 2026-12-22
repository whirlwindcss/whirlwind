import { segment } from "./candidate";
import { mask } from "./mask";
import type { Theme } from "./theme";

/** A call such as `--spacing(4)` that is written wrong or names something that does not exist. */
export class FunctionError extends Error {}

const CALL = /(?<![\w-])(--spacing|--alpha|--theme|theme)\(/;

/** Tailwind v3 names for the parts of a theme, as `theme(colors.red.500)` uses them. */
const OLD_NAMES: Record<string, string> = {
  colors: "color",
  screens: "breakpoint",
  borderRadius: "radius",
  boxShadow: "shadow",
  dropShadow: "drop-shadow",
  fontFamily: "font",
  fontSize: "text",
  fontWeight: "font-weight",
  letterSpacing: "tracking",
  lineHeight: "leading",
  maxWidth: "container",
  transitionTimingFunction: "ease",
  animation: "animate",
  aspectRatio: "aspect",
};

/**
 * Works out `--spacing()`, `--alpha()`, `--theme()` and `theme()` in a piece of
 * CSS. Comments, strings and `@import` lines are left alone. Queries such as
 * `@media` cannot read variables, so there a theme value is written out.
 */
export function callFunctions(css: string, theme: Theme, isQuery = false): string {
  if (!CALL.test(css)) return css;
  const bare = mask(css);
  let out = "";
  let index = 0;
  for (const match of bare.matchAll(new RegExp(CALL, "g"))) {
    // Inside a call that is already written out.
    if (match.index < index) continue;
    const rule = isQuery ? "@media" : (/@[\w-]+[^;{}]*$/.exec(bare.slice(ruleStart(bare, match.index), match.index))?.[0] ?? "");
    if (/^@import\b/.test(rule)) continue;
    const open = match.index + match[0].length;
    const close = closing(bare, open);
    const written = css.slice(match.index, close + 1);
    out += css.slice(index, match.index) + call(match[1], css.slice(open, close), written, theme, rule !== "");
    index = close + 1;
  }
  return out + css.slice(index);
}

const ruleStart = (css: string, index: number) =>
  Math.max(...[";", "{", "}"].map((char) => (index === 0 ? -1 : css.lastIndexOf(char, index - 1)))) + 1;

/** Where the parenthesis before `from` closes. */
export function closing(css: string, from: number): number {
  let depth = 1;
  for (let index = from; index < css.length; index++) {
    if (css[index] === "(") depth++;
    else if (css[index] === ")" && --depth === 0) return index;
  }
  throw new FunctionError(`${css.slice(from - 1, from + 20)}: is missing a closing parenthesis`);
}

function call(name: string, inside: string, written: string, theme: Theme, isQuery: boolean): string {
  if (name === "theme" || name === "--theme") {
    // A fallback may hold commas of its own, and calls.
    const [path, ...fallback] = segment(inside, ",");
    return themeValue(path, fallback.join(",").trim(), { written, theme, isLiteral: isQuery || name === "theme" });
  }
  const args = callFunctions(inside, theme, isQuery).trim();
  if (name === "--spacing") {
    if (args === "" || segment(args, ",").length > 1) throw new FunctionError(`${written}: needs one number, like --spacing(4)`);
    if (theme.get("--spacing") === undefined) throw new FunctionError(`${written}: needs --spacing in your theme`);
    return `calc(var(--spacing) * ${args})`;
  }
  const [color, alpha, ...more] = segment(args, "/").map((part) => part.trim());
  if (!color || !alpha || more.length) throw new FunctionError(`${written}: needs a color and an opacity, like --alpha(red / 50%)`);
  return withAlpha(color, alpha);
}

/** `color-mix()` takes percentages only, so 0.5 becomes 50%. */
function withAlpha(color: string, alpha: string): string {
  const share = /^(?:\d+\.?\d*|\.\d+)$/.test(alpha) ? `${Number((Number(alpha) * 100).toFixed(6))}%` : alpha;
  return share === "100%" ? color : `color-mix(in oklab, ${color} ${share}, transparent)`;
}

function themeValue(
  argument: string,
  fallback: string,
  { written, theme, isLiteral }: { written: string; theme: Theme; isLiteral: boolean },
): string {
  const [target, alpha] = segment(argument.trim().replace(/^(["'])(.*)\1$/, "$2"), "/").map((part) => part.trim());
  const path = target.replace(/\s+inline$/, "");
  const value = path.startsWith("--") ? variable(path, theme, isLiteral || path !== target) : oldPath(path, theme);
  if (value !== null) {
    // The fallback also counts when the variable is missing where the class is used.
    const whole = fallback && value === `var(${path})` ? `var(${path}, ${callFunctions(fallback, theme, isLiteral)})` : value;
    return alpha ? withAlpha(whole, alpha) : whole;
  }
  if (fallback) return callFunctions(fallback, theme, isLiteral);
  throw new FunctionError(`${written}: no such theme value. Check the name, or give a fallback after a comma.`);
}

function variable(name: string, theme: Theme, isLiteral: boolean): string | null {
  const value = theme.get(name);
  if (value === undefined) return null;
  return isLiteral ? value : theme.reference(name);
}

/** `colors.red.500` and `spacing[2.5]`, as the values themselves. */
function oldPath(path: string, theme: Theme): string | null {
  const [group, ...keys] = [...path.matchAll(/\[([^\]]+)\]|[^.[\]]+/g)].map((match) => match[1] ?? match[0]);
  if (!group) return null;
  const rest = keys.filter((key) => key !== "DEFAULT").map((key) => key.replaceAll(".", "\\."));
  const value = theme.get(`--${[OLD_NAMES[group] ?? group, ...rest].join("-")}`);
  if (value !== undefined || group !== "spacing" || keys.length !== 1) return value ?? null;
  const unit = /^(\d*\.?\d+)([a-z]+)$/.exec(theme.get("--spacing") ?? "");
  const times = Number(keys[0]);
  if (times === 0) return "0px";
  return unit && Number.isFinite(times) ? `${Number((Number(unit[1]) * times).toFixed(6))}${unit[2]}` : null;
}
