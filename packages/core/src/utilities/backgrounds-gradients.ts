import type { Modifier } from "../candidate";
import { atRule, decl } from "../css";
import { inferDataType, isPositiveInteger } from "./infer-type";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

/**
 * Gradient utilities, ported from Tailwind CSS v4 (MIT): `bg-linear-*`,
 * `bg-radial`, `bg-conic-*` and the `from-*` / `via-*` / `to-*` colour stops
 * and stop positions.
 */
export function gradients(kit: Kit): void {
  registerGradientProperties(kit);
  linear(kit);
  conic(kit);
  radial(kit);
  stops(kit);
}

const COLOR_KEYS = ["--background-color", "--color"];

const LINEAR_DIRECTIONS: Record<string, string> = {
  "to-t": "to top",
  "to-tr": "to top right",
  "to-r": "to right",
  "to-br": "to bottom right",
  "to-b": "to bottom",
  "to-bl": "to bottom left",
  "to-l": "to left",
  "to-tl": "to top left",
};

const HUE_METHODS = new Set(["longer", "shorter", "increasing", "decreasing"]);

function registerGradientProperties({ u }: Kit): void {
  u.property("--tw-gradient-position");
  u.property("--tw-gradient-from", "<color>", "#0000");
  u.property("--tw-gradient-via", "<color>", "#0000");
  u.property("--tw-gradient-to", "<color>", "#0000");
  u.property("--tw-gradient-stops");
  u.property("--tw-gradient-via-stops");
  u.property("--tw-gradient-from-position", "<length-percentage>", "0%");
  u.property("--tw-gradient-via-position", "<length-percentage>", "50%");
  u.property("--tw-gradient-to-position", "<length-percentage>", "100%");
}

/** `/oklch`, `/longer`, `/[in_hsl]`: the colour space a gradient interpolates in. */
function interpolation(modifier: Modifier | null): string {
  if (modifier?.kind === "arbitrary") return modifier.value;
  if (modifier?.kind !== "named") return "in oklab";
  return HUE_METHODS.has(modifier.value) ? `in oklch ${modifier.value} hue` : `in ${modifier.value}`;
}

/** An arbitrary gradient: the value is both the position and the fallback stops. */
function arbitraryGradient(fn: string, value: string): Output {
  return [decl("--tw-gradient-position", value), decl("background-image", `${fn}(var(--tw-gradient-stops,${value}))`)];
}

/** `bg-linear-to-r`, `bg-linear-45`, `-bg-linear-45/oklch`, `bg-linear-[25deg,red,blue]`. */
function linear({ u }: Kit): void {
  u.functional("bg-linear", (c) => {
    if (!c.value) return null;
    if (c.value.kind === "arbitrary") {
      if (c.modifier) return null;
      const type = c.value.dataType ?? inferDataType(c.value.value, ["angle"]);
      if (type === "angle") return arbitraryGradient("linear-gradient", c.negative ? `calc(${c.value.value} * -1)` : c.value.value);
      return c.negative ? null : arbitraryGradient("linear-gradient", c.value.value);
    }
    let value = c.value.value;
    if (!c.negative && Object.hasOwn(LINEAR_DIRECTIONS, value)) value = LINEAR_DIRECTIONS[value];
    else if (isPositiveInteger(value)) value = c.negative ? `calc(${value}deg * -1)` : `${value}deg`;
    else return null;
    return [
      decl("--tw-gradient-position", value),
      atRule("supports", "(background-image: linear-gradient(in lab, red, red))", [
        decl("--tw-gradient-position", `${value} ${interpolation(c.modifier)}`),
      ]),
      decl("background-image", "linear-gradient(var(--tw-gradient-stops))"),
    ];
  });
  // The v3 name keeps v3 behaviour: no sRGB fallback.
  for (const [short, position] of Object.entries(LINEAR_DIRECTIONS)) {
    u.static(`bg-gradient-${short}`, () => [
      decl("--tw-gradient-position", `${position} in oklab`),
      decl("background-image", "linear-gradient(var(--tw-gradient-stops))"),
    ]);
  }
}

/** `bg-conic`, `bg-conic-45`, `-bg-conic-90/longer`, `bg-conic-[from_45deg_at_center]`. */
function conic({ u }: Kit): void {
  u.functional("bg-conic", (c) => {
    if (c.value?.kind === "arbitrary") return c.modifier ? null : arbitraryGradient("conic-gradient", c.value.value);
    const method = interpolation(c.modifier);
    if (!c.value) {
      if (c.negative) return null;
      return [decl("--tw-gradient-position", method), decl("background-image", "conic-gradient(var(--tw-gradient-stops))")];
    }
    const angle = c.value.value;
    if (!isPositiveInteger(angle)) return null;
    const from = c.negative ? `calc(${angle}deg * -1)` : `${angle}deg`;
    return [decl("--tw-gradient-position", `from ${from} ${method}`), decl("background-image", "conic-gradient(var(--tw-gradient-stops))")];
  });
}

/** `bg-radial`, `bg-radial/srgb`, `bg-radial-[at_25%_25%]`. */
function radial({ u }: Kit): void {
  u.functional("bg-radial", (c) => {
    if (c.negative) return null;
    if (!c.value) {
      return [
        decl("--tw-gradient-position", interpolation(c.modifier)),
        decl("background-image", "radial-gradient(var(--tw-gradient-stops))"),
      ];
    }
    if (c.value.kind !== "arbitrary" || c.modifier) return null;
    return arbitraryGradient("radial-gradient", c.value.value);
  });
}

type StopBuilders = { color: (value: string) => Output; position: (value: string) => Output };

const STOPS =
  "var(--tw-gradient-via-stops, var(--tw-gradient-position), var(--tw-gradient-from) var(--tw-gradient-from-position), var(--tw-gradient-to) var(--tw-gradient-to-position))";
const VIA_STOPS =
  "var(--tw-gradient-position), var(--tw-gradient-from) var(--tw-gradient-from-position), var(--tw-gradient-via) var(--tw-gradient-via-position), var(--tw-gradient-to) var(--tw-gradient-to-position)";

/** `from-red-500`, `via-[#123]/50`, `to-30%`, `from-[10px]`, `via-none`. */
function stops(kit: Kit): void {
  stop(kit, "from", {
    color: (value) => [decl("--tw-sort", "--tw-gradient-from"), decl("--tw-gradient-from", value), decl("--tw-gradient-stops", STOPS)],
    position: (value) => [decl("--tw-gradient-from-position", value)],
  });
  kit.staticUtility("via-none", [["--tw-gradient-via-stops", "initial"]]);
  stop(kit, "via", {
    color: (value) => [
      decl("--tw-sort", "--tw-gradient-via"),
      decl("--tw-gradient-via", value),
      decl("--tw-gradient-via-stops", VIA_STOPS),
      decl("--tw-gradient-stops", "var(--tw-gradient-via-stops)"),
    ],
    position: (value) => [decl("--tw-gradient-via-position", value)],
  });
  stop(kit, "to", {
    color: (value) => [decl("--tw-sort", "--tw-gradient-to"), decl("--tw-gradient-to", value), decl("--tw-gradient-stops", STOPS)],
    position: (value) => [decl("--tw-gradient-to-position", value)],
  });
}

function stop(kit: Kit, root: string, build: StopBuilders): void {
  kit.u.functional(root, (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") return arbitraryStop(kit, c, build);
    const color = kit.color(c, COLOR_KEYS, build.color);
    if (color) return color;
    if (c.modifier) return null;
    const named = c.value.value;
    const themed = kit.theme.resolve(named, ["--gradient-color-stop-positions"]);
    if (themed) return build.position(themed);
    return named.endsWith("%") && isPositiveInteger(named.slice(0, -1)) ? build.position(named) : null;
  });
}

function arbitraryStop(kit: Kit, c: Functional, build: StopBuilders): Output | null {
  if (c.value?.kind !== "arbitrary") return null;
  const value = c.value.value;
  const type = c.value.dataType ?? inferDataType(value, ["color", "length", "percentage"]);
  if (type === "length" || type === "percentage") return c.modifier ? null : build.position(value);
  return anyColor(kit, value, c.modifier, build.color);
}

/** Tailwind's `asColor`: an arbitrary value used as a colour, with the opacity modifier applied. */
export function anyColor(kit: Kit, value: string, modifier: Modifier | null, build: (value: string) => Output): Output | null {
  const alpha = kit.opacity(modifier);
  if (alpha === null) return null;
  return build(alpha ? kit.withAlpha(value, alpha) : value);
}
