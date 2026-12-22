import { type Candidate, parseCandidate } from "../candidate";
import { type Color, contrast, parseColor } from "../color";
import type { Compiler } from "../compile";
import { parseDuration } from "../motion/spring";

/** Advice about classes that work but read badly, together on one element. */
export type Advice = { rule: string; name: string; message: string };

type Parsed = Candidate & { variant: string };

/** Interface motion feels slow past this. */
const SLOW_MS = 300;
/** Drawers cover more ground, so they get longer. */
const SLOW_DRAWER_MS = 500;
const READABLE = 4.5;
const READABLE_LARGE = 3;
const LARGE = /^(2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)$/;
/** The states a color pair is checked in. Others mix with too many things to call. */
const STATES = ["", "hover", "focus", "active", "dark"];

/** `needsRing` says the element is a control with no focus style in sight. */
export function advise(classes: string[], compiler: Compiler, needsRing: boolean): Advice[] {
  const parsed = classes.flatMap((name): Parsed[] => {
    const candidate = parseCandidate(name, compiler.utilities);
    return candidate ? [{ ...candidate, variant: candidate.variants.join(":") }] : [];
  });
  return [...motion(parsed), ...(needsRing ? focus(parsed) : []), ...colors(parsed, compiler)];
}

const valueText = (item: Parsed): string => (item.kind === "functional" ? (item.value?.value ?? "") : "");
const baseOf = (item: Parsed): string => item.raw.slice(item.variant ? item.variant.length + 1 : 0);

/** Moving or shrinking leaves the pointer outside, which ends the hover, which moves it back. Growing is fine. */
function movesAway(item: Parsed): boolean {
  if (item.kind === "static" || !item.value) return false;
  const root = item.kind === "arbitrary" ? item.property : item.root;
  const written = item.kind === "arbitrary" ? item.value : item.value.value;
  const amounts = written.split(/[\s,]+/).map((part) => Number.parseFloat(part));
  if (/^translate(-[xy])?$/.test(root)) return amounts.some((amount) => amount !== 0);
  if (!/^scale(-[xy])?$/.test(root)) return false;
  const isPercent = written.includes("%") || (item.kind === "functional" && item.value.kind === "named");
  return amounts.some((amount) => Math.abs(amount) < (isPercent ? 100 : 1));
}

/** What to write instead, for an element that moves away from the pointer. */
function holdStill(item: Parsed): string {
  if (item.variants.some((variant) => /^\*{1,2}$/.test(variant))) {
    return "Give each child a wrapper with group on it, and put group-hover: on the part inside that moves.";
  }
  const variant = item.variants.map((name) => (name === "hover" ? "group-hover" : name)).join(":");
  return `Put group on a wrapper and write ${variant}:${baseOf(item)} here.`;
}

function motion(items: Parsed[]): Advice[] {
  const out: Advice[] = [];
  const bases = new Set(items.map(baseOf));
  const minded = items.some((item) => /motion-(safe|reduce)/.test(item.variant));
  const limit = bases.has("ease-drawer") ? SLOW_DRAWER_MS : SLOW_MS;
  for (const item of items) {
    const base = baseOf(item);
    if (base === "transition-all") {
      out.push({
        rule: "transition-all",
        name: item.raw,
        message: "animates things you did not plan, like size. Name what changes, as in transition-colors.",
      });
    }
    if (item.kind === "functional" && item.root === "duration") {
      const ms = /^\d+$/.test(valueText(item)) ? Number(valueText(item)) : parseDuration(valueText(item));
      if (ms !== null && ms > limit)
        out.push({ rule: "slow-motion", name: item.raw, message: `is slow for an interface. Stay at ${limit}ms or less.` });
    }
    if (base === "ease-in") {
      out.push({
        rule: "ease-in",
        name: item.raw,
        message: "starts slowly, so it feels late. Use ease-out for anything that appears or answers a click.",
      });
    }
    if (item.variants.includes("hover") && !item.variants.includes("group-hover") && movesAway(item)) {
      const message = `moves this away from the pointer, so it flickers at the edge. ${holdStill(item)}`;
      out.push({ rule: "hover-flicker", name: item.raw, message });
    }
    if (/^animate-(bounce|ping)$/.test(base) && !minded) {
      out.push({
        rule: "reduced-motion",
        name: item.raw,
        message: `keeps moving for people who asked for less motion. Write motion-safe:${base}.`,
      });
    }
  }
  return out;
}

/** A focus ring taken away and not replaced leaves keyboard users lost. */
function focus(items: Parsed[]): Advice[] {
  const removed = items.find((item) => /^outline-(none|hidden)$/.test(baseOf(item)) && !/focus-within/.test(item.variant));
  if (!removed) return [];
  return [{ rule: "focus-ring", name: removed.raw, message: "hides the focus ring. Add one back, as in focus-visible:ring-2." }];
}

type Shade = { item: Parsed; color: (theme: string | null) => Color | null };

/** Text and background set on the same element, in every theme that shows them. */
function colors(items: Parsed[], compiler: Compiler): Advice[] {
  const out: Advice[] = [];
  // An image or a see-through layer could be anything, so there is nothing to measure.
  if (items.some((item) => /^(bg-(linear|radial|conic|gradient)|bg-clip-text|opacity-|mix-blend)/.test(baseOf(item)))) return out;
  const find = (root: string, variant: string): Shade | "unclear" | null => {
    const matches = items.filter((item) => item.kind === "functional" && item.root === root && item.variant === variant);
    if (
      matches.some((item) => isUnclear(item, compiler)) ||
      items.some((item) => item.variant === variant && SEE_THROUGH.test(baseOf(item)))
    ) {
      return "unclear";
    }
    for (const item of matches.reverse()) {
      const color = shade(item, compiler);
      if (color) return { item, color };
    }
    return null;
  };
  const large = items.some(
    (item) => item.variant === "" && item.kind === "functional" && item.root === "text" && LARGE.test(valueText(item)),
  );
  const needed = large ? READABLE_LARGE : READABLE;
  const themes = [...compiler.themes.all];
  const changesInDark = find("bg", "dark") !== null || find("text", "dark") !== null;
  for (const state of STATES) {
    const back = find("bg", state) ?? (find("text", state) ? find("bg", "") : null);
    const text = find("text", state) ?? find("text", "");
    // A color that cannot be worked out still covers the one below it.
    if (!back || !text || back === "unclear" || text === "unclear") continue;
    const shown = themes.filter(([, { scheme }]) => (state === "dark" ? scheme === "dark" : !changesInDark || scheme === "light"));
    const names = themes.length ? shown.map(([name]) => name) : [null];
    const ratios = names
      .flatMap((name) => {
        const [a, b] = [text.color(name), back.color(name)];
        return a && b ? [{ name, ratio: contrast(a, b) }] : [];
      })
      .sort((a, z) => a.ratio - z.ratio);
    const [worst] = ratios;
    if (!worst || worst.ratio >= needed) continue;
    // Fixed colors are the same everywhere, so no theme is to blame.
    const where = worst.name && worst.ratio !== ratios.at(-1)?.ratio ? ` in the ${worst.name} theme` : "";
    out.push({
      rule: "contrast",
      name: text.item.raw,
      message: `on ${back.item.raw} is hard to read${where}. Contrast is ${(Math.floor(worst.ratio * 10) / 10).toFixed(1)} to 1 and needs ${needed}.`,
    });
  }
  return out;
}

const SEE_THROUGH = /^(?:bg|text)-(?:transparent|current|inherit)$/;

/** A color, or a picture, that `shade` cannot give a solid answer for. */
function isUnclear(item: Parsed, compiler: Compiler): boolean {
  if (item.kind !== "functional" || !item.value || shade(item, compiler)) return false;
  if (item.modifier) return shade({ ...item, modifier: null }, compiler) !== null || item.value.kind === "arbitrary";
  if (item.root === "bg") return true;
  return item.value.kind === "arbitrary" && /^(?:var|--|#|rgb|hsl|ok|color|lab|lch)/.test(item.value.value);
}

const VARIABLE = /^var\((--[\w-]+)\)$/;

/** How to work out a class's color in a theme. Null when the class sets no solid color. */
function shade(item: Parsed, compiler: Compiler): Shade["color"] | null {
  if (item.kind !== "functional" || !item.value || item.modifier) return null;
  const written = item.value.kind === "arbitrary" ? item.value.value : `var(--color-${item.value.value})`;
  const read = (theme: string | null): Color | null => {
    let value: string | undefined = written;
    for (let steps = 0; value !== undefined && steps < 8; steps++) {
      const name: string | undefined = VARIABLE.exec(value)?.[1];
      if (!name) break;
      value = (theme === null ? undefined : compiler.themes.all.get(theme)?.values.get(name)) ?? compiler.theme.get(name);
    }
    const color = value === undefined ? null : parseColor(value);
    return color && color.a === 1 ? color : null;
  };
  const first = compiler.themes.names[0] ?? null;
  return read(first) ? read : null;
}
