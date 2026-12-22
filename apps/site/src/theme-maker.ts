import { type Color, contrast, formatColor, parseColor } from "../../../packages/core/src/color";
import { BUILT_IN, PACE } from "../../../packages/core/src/themes/built-in";
import { derive, type ThemeValues } from "../../../packages/core/src/themes/derive";
import { CODE } from "./code-colors";
import { esc } from "./escape";

export const TINTS = { none: "None", some: "A little", more: "More" } as const;
export const CORNERS = { square: "Square", soft: "Soft", round: "Round" } as const;
export const PACES = { brisk: "Brisk", steady: "Steady", gentle: "Gentle" } as const;

export type Options = {
  color: string;
  /** Null uses the main color for highlights too. */
  accent: string | null;
  tint: keyof typeof TINTS;
  corners: keyof typeof CORNERS;
  pace: keyof typeof PACES;
  name: string;
};
export type Made = { light: ThemeValues; dark: ThemeValues; css: string };

export const DEFAULTS: Options = { color: "#4f46e5", accent: null, tint: "some", corners: "soft", pace: "steady", name: "brand" };

export const LONGEST_NAME = 30;
const LIGHT_PAGE = { some: { l: 0.985, c: 0.008 }, more: { l: 0.96, c: 0.028 } };
const DARK_PAGE = { none: { l: 0.25, c: 0 }, some: { l: 0.25, c: 0.018 }, more: { l: 0.26, c: 0.045 } };
/** Light enough to stand out from a dark page. */
const DARK_FILL = 0.72;
const RADII = {
  square: { md: "0", lg: "0", xl: "0", "2xl": "0" },
  soft: { md: "0.375rem", lg: "0.5rem", xl: "0.75rem", "2xl": "1rem" },
  round: { md: "0.75rem", lg: "1rem", xl: "1.25rem", "2xl": "1.75rem" },
};
const SPEEDS = { brisk: PACE.brisk, steady: PACE.steady, gentle: PACE.drifting };

/** A color as people write it, or null. A solid one, since text has to be readable on it. */
export function readColor(written: string): string | null {
  const text = written.trim();
  const color = /^(?:[\da-f]{3}|[\da-f]{6})$/i.test(text) ? `#${text}` : text;
  return parseColor(color)?.a === 1 ? color : null;
}

const parse = (color: string): Color => {
  const parsed = parseColor(color);
  if (!parsed) throw new Error(`Cannot read the color ${color}`);
  return parsed;
};

/** The same hue on the page, faintly. A gray stays gray. */
const page = ({ h, c }: Color, { l, c: most }: { l: number; c: number }) => formatColor({ l, c: Math.min(most, c / 2), h, a: 1 });

/** The color for a dark page. One that is light enough already stays as it was written. */
function lighten(written: string): string {
  const color = parse(written);
  return color.l >= DARK_FILL ? written : formatColor({ ...color, l: DARK_FILL, c: Math.min(color.c, 0.17) });
}

/** A light and a dark theme from a color or two, and the CSS that makes them. */
export function makeTheme({ color, accent, tint, corners, pace, name }: Options): Made {
  const main = parse(color);
  const light = new Map([
    ...(tint === "none" ? [] : [["--color-page", page(main, LIGHT_PAGE[tint])] as const]),
    ["--color-primary", color],
    ...(accent ? [["--color-accent", accent] as const] : []),
  ]);
  const dark = new Map([
    ["--color-page", page(main, DARK_PAGE[tint])],
    ["--color-primary", lighten(color)],
    ...(accent ? [["--color-accent", lighten(accent)] as const] : []),
  ]);
  const shared = new Map([...(corners === "soft" ? [] : radii(corners)), ...(pace === "steady" ? [] : speeds(pace))]);
  const blocks = [
    block(`@theme "${name}"`, light),
    block(`@theme "${name}-dark"`, dark),
    ...(shared.size ? [block("@theme", shared)] : []),
  ];
  const css = ['@import "@whirlwindcss/core";', `@themes ${name}, ${name}-dark;`, "", ...blocks].join("\n");
  return { light: complete(name, light, "light"), dark: complete(`${name}-dark`, dark, "dark"), css };
}

const complete = (name: string, own: Map<string, string>, scheme: string) =>
  derive(name, new Map([["color-scheme", scheme], ...own]), () => undefined);
const block = (rule: string, values: Map<string, string>) =>
  `${rule} {\n${[...values].map(([key, value]) => `  ${key}: ${value};\n`).join("")}}`;
const radii = (corners: Options["corners"]) => Object.entries(RADII[corners]).map(([size, value]) => [`--radius-${size}`, value] as const);

function speeds(name: Options["pace"]): Array<readonly [string, string]> {
  const { enter, exit, travel, press } = SPEEDS[name];
  return [
    ["--ww-enter-duration", `${enter}ms`],
    ["--ww-exit-duration", `${exit}ms`],
    ["--ww-enter-distance", `${travel}rem`],
    ["--ww-exit-distance", `${travel}rem`],
    ["--ww-press-scale", `${press}`],
  ];
}

/** Everything a preview needs on its own element, defaults included. */
export function previewValues({ corners, pace }: Options, { scheme, values }: ThemeValues): Map<string, string> {
  return new Map([["color-scheme", scheme], ...values, ...radii(corners), ...speeds(pace)]);
}

const TEXT_ON = [
  ...["ink", "muted", "link"].flatMap((text) => ["page", "surface", "raised"].map((back) => [text, back])),
  ...["primary", "accent", "success", "warning", "danger"].map((fill) => [`on-${fill}`, fill]),
];

/** The lowest contrast any text has, over both themes. */
export function leastContrast({ light, dark }: Made): number {
  const all = [light, dark].flatMap(({ values }) =>
    TEXT_ON.map(([text, back]) => contrast(parse(values.get(`--color-${text}`) ?? ""), parse(values.get(`--color-${back}`) ?? ""))),
  );
  return Math.min(...all);
}

const shorten = (name: string) => name.slice(0, LONGEST_NAME).replace(/-+$/, "");

/** Small letters, digits and dashes. A name we use already would change our theme instead of making one. */
export function toName(written: string): string {
  const name = written
    .toLowerCase()
    .replace(/[^a-z\d]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!name) return DEFAULTS.name;
  if (/^\d/.test(name)) return shorten(`theme-${name}`);
  const short = shorten(name);
  return short === "all" || Object.hasOwn(BUILT_IN, short) ? `my-${short}` : short;
}

export const toHash = ({ accent, ...rest }: Options): string => `#${new URLSearchParams({ ...rest, ...(accent ? { accent } : {}) })}`;

/** The choices in a link. Anyone can write one, so whatever makes no sense becomes the default. */
export function fromHash(hash: string): Options {
  const given = new URLSearchParams(hash.replace(/^#/, ""));
  const pick = <T extends string>(key: string, choices: Record<T, string>, otherwise: T): T => {
    const value = given.get(key) ?? "";
    return Object.hasOwn(choices, value) ? (value as T) : otherwise;
  };
  return {
    color: readColor(given.get("color") ?? "") ?? DEFAULTS.color,
    accent: readColor(given.get("accent") ?? ""),
    tint: pick("tint", TINTS, DEFAULTS.tint),
    corners: pick("corners", CORNERS, DEFAULTS.corners),
    pace: pick("pace", PACES, DEFAULTS.pace),
    name: toName(given.get("name") ?? ""),
  };
}

/** The CSS above as HTML, in the colors of the other code on the site. */
export const colorCode = (css: string): string =>
  esc(css).replace(/(@[\w-]+)|(--[\w-]+)(?=:)|((?<=: )[^;\n]+)|(&quot;[^&]*&quot;)/g, (all, rule, property) => {
    const color = rule ? CODE.tag : property ? CODE.property : CODE.text;
    return `<span style="color:${color}">${all}</span>`;
  });

/** What the page says about contrast. */
export function contrastNote(least: number): string {
  // Rounded down, so it never claims more than there is.
  return `The lowest text contrast here is ${(Math.floor(least * 10) / 10).toFixed(1)} to 1. Accessibility rules ask for 4.5.`;
}
