import { type Color, contrast, formatColor, parseColor } from "../color";

/** Every color a theme has. Each is a class: `bg-page`, `text-ink`, `border-line`, `text-on-primary`. */
export const TOKENS = [
  "page",
  "surface",
  "raised",
  "ink",
  "muted",
  "line",
  "link",
  "primary",
  "on-primary",
  "accent",
  "on-accent",
  "success",
  "on-success",
  "warning",
  "on-warning",
  "danger",
  "on-danger",
];
export type Scheme = "light" | "dark";
export type ThemeValues = { scheme: Scheme; values: Map<string, string> };

/** What WCAG AA asks of body text, with a little room for rounding. */
const READABLE = 4.6;
const STATUS = { success: 150, warning: 80, danger: 25 };

const BLACK: Color = { l: 0, c: 0, h: 0, a: 1 };
const WHITE: Color = { l: 1, c: 0, h: 0, a: 1 };

/** Moves lightness towards `end` until the text can be read on every background. */
function readable(color: Color, backgrounds: Color[], end: Color): Color {
  const step = end === BLACK ? -0.01 : 0.01;
  for (let next = color; next.l > 0 && next.l < 1; next = { ...next, l: next.l + step }) {
    if (backgrounds.every((back) => contrast(next, back) >= READABLE)) return next;
  }
  return end;
}

/** The page a little lighter or darker, but never so far that text in `end` stops being readable on it. */
function shade(page: Color, shift: number, change: Partial<Color>, end: Color): Color {
  for (let amount = shift; Math.abs(amount) > 0.004; amount /= 2) {
    const next = { ...page, ...change, l: Math.min(1, Math.max(0, page.l + amount)) };
    if (contrast(end, next) >= READABLE) return next;
  }
  return page;
}

/** Near black or near white with a trace of the fill's hue, whichever reads better on it. */
function textOn(fill: Color): Color {
  const dark = { l: 0.17, c: Math.min(fill.c, 0.03), h: fill.h, a: 1 };
  const light = { l: 0.99, c: Math.min(fill.c, 0.01), h: fill.h, a: 1 };
  const best = contrast(light, fill) >= contrast(dark, fill) ? light : dark;
  if (contrast(best, fill) >= READABLE) return best;
  // On a mid-tone, pure black can win where the tinted one lost, so compare again.
  return contrast(WHITE, fill) >= contrast(BLACK, fill) ? WHITE : BLACK;
}

type Lookup = (variable: string) => string | undefined;
type Read = (token: string) => Color | null;

/** Reads the colors an author gave, following `var()` to other tokens. `workOut` supplies the ones they left out. */
function reader(name: string, own: ReadonlyMap<string, string>, lookup: Lookup, workOut: (token: string) => Color): Read {
  const open = new Set<string>();
  const follow = (value: string): Color | null => {
    const variable = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value)?.[1];
    if (!variable) return parseColor(value);
    if (open.has(variable)) throw new Error(`@theme "${name}": ${variable} points back at itself`);
    open.add(variable);
    try {
      const next = own.get(variable) ?? lookup(variable);
      if (next !== undefined) return follow(next);
      const token = variable.replace("--color-", "");
      return TOKENS.includes(token) ? workOut(token) : null;
    } finally {
      open.delete(variable);
    }
  };
  return (token) => {
    const written = own.get(`--color-${token}`);
    if (written === undefined) return null;
    const color = follow(`var(--color-${token})`);
    if (!color) throw new Error(`@theme "${name}": cannot read --color-${token}: ${written}. Use hex, rgb(), hsl() or oklch().`);
    return color;
  };
}

/** How each missing color follows from the others. `get` gives a color, written or worked out. */
function rules(get: (token: string) => Color, read: Read, asked: Scheme | null): Record<string, () => Color> {
  // The page decides which way text goes. A color-scheme that disagrees with it must not hide the text.
  const givenPage = read("page");
  const darkText = givenPage ? contrast(BLACK, givenPage) >= contrast(WHITE, givenPage) : asked !== "dark";
  const end = darkText ? BLACK : WHITE;
  const given = [givenPage, read("primary")].filter((color) => color !== null);
  // Text takes a trace of the page's hue, or of the primary color's on a page with none.
  const tinted = given.find((color) => color.c > 0.002);
  const h = tinted?.h ?? 260;
  const gray = !tinted && given.length > 0;
  const tint = (page: Color) => Math.min(page.c, 0.03);
  const inkChroma = (page: Color) => (gray ? 0 : darkText ? 0.02 + tint(page) / 2 : tint(page) / 3);
  const backgrounds = () => ["page", "surface", "raised"].map(get);
  const status = (hue: number, l: number, c = 0.14) => ({ l, c, h: hue, a: 1 });

  return {
    page: () => (darkText ? { ...WHITE, h } : { l: 0.26, c: gray ? 0 : 0.017, h, a: 1 }),
    surface: () => shade(get("page"), darkText ? -0.025 : -0.035, { c: get("page").c + (darkText && !gray ? 0.003 : 0), h }, end),
    raised: () => shade(get("page"), darkText ? 0.02 : 0.05, { c: get("page").c / (darkText ? 2 : 1) }, end),
    ink: () => readable({ l: darkText ? 0.2 : 0.96, c: inkChroma(get("page")), h, a: 1 }, backgrounds(), end),
    muted: () => readable({ ...get("ink"), l: darkText ? 0.47 : 0.74 }, backgrounds(), end),
    line: () => ({ ...get("ink"), a: darkText ? 0.12 : 0.14 }),
    link: () => readable(get("primary"), backgrounds(), end),
    primary: () => ({ l: darkText ? 0.55 : 0.72, c: 0.17, h: 260, a: 1 }),
    accent: () => get("primary"),
    success: () => status(STATUS.success, darkText ? 0.52 : 0.76),
    warning: () => status(STATUS.warning, 0.8),
    danger: () => (darkText ? status(STATUS.danger, 0.52, 0.2) : status(STATUS.danger, 0.76)),
  };
}

/**
 * Completes a theme. Whatever the author wrote is kept to the letter, and every
 * color they left out is worked out from the ones they gave. `lookup` finds
 * tokens outside the theme, so a value may be `var(--color-sky-600)`.
 */
export function derive(name: string, own: ReadonlyMap<string, string>, lookup: Lookup): ThemeValues {
  const written = own.get("color-scheme");
  const asked = written === "dark" || written === "light" ? written : null;
  const known = new Map<string, Color>();
  const get = (token: string): Color => {
    const color = known.get(token) ?? read(token) ?? (token.startsWith("on-") ? textOn(get(token.slice(3))) : rule[token]());
    known.set(token, color);
    return color;
  };
  const read = reader(name, own, lookup, (token) => get(token));
  const rule = rules(get, read, asked);

  const values = new Map(TOKENS.map((token) => [`--color-${token}`, own.get(`--color-${token}`) ?? formatColor(get(token))]));
  for (const [variable, value] of own) if (variable.startsWith("--")) values.set(variable, value);
  // Checked even when nothing is worked out from them, so a typo never slips through.
  for (const token of TOKENS) read(token);
  const page = get("page");
  return { scheme: asked ?? (contrast(BLACK, page) >= contrast(WHITE, page) ? "light" : "dark"), values };
}
