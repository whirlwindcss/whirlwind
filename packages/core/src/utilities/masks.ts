import { decl } from "../css";
import type { Kit } from "./kit";
import { inferDataType, isPositiveInteger, isSpacingMultiplier } from "./masks-infer";
import type { Functional, Output } from "./registry";

/**
 * Masks utilities: `mask-image`, its size, position, repeat, clip, origin,
 * mode, type and composite, plus Tailwind's composable gradient masks
 * (`mask-linear-*`, `mask-radial-*`, `mask-conic-*` and the edge masks
 * `mask-t-from-*` and friends), which all intersect through one `mask-image`.
 */
export function masks(kit: Kit): void {
  maskImage(kit);
  maskKeywords(kit);
  registerProperties(kit);
  edgeMasks(kit);
  angleMask(kit, "linear", "linear-gradient", "var(--tw-mask-linear-position)");
  radialMask(kit);
  angleMask(kit, "conic", "conic-gradient", "from var(--tw-mask-conic-position)");
}

const MASK_IMAGE = "var(--tw-mask-linear), var(--tw-mask-radial), var(--tw-mask-conic)";
const STOP_COLOR_KEYS = ["--background-color", "--color"];
const WHITE = "linear-gradient(#fff, #fff)";

type StopKind = "color" | "position";
type StopBuild = (kind: StopKind, value: string) => Output;

/** `mask-none` and `mask-[...]`, which sorts an arbitrary value into position, size or image. */
function maskImage({ u, staticUtility }: Kit): void {
  staticUtility("mask-none", [["mask-image", "none"]]);
  u.functional("mask", (c) => {
    if (c.value?.kind !== "arbitrary" || c.modifier || c.negative) return null;
    const value = c.value.value;
    const type = c.value.dataType ?? inferDataType(value, ["image", "percentage", "position", "bg-size", "length", "url"]);
    if (type === "percentage" || type === "position") return [decl("mask-position", value)];
    if (type === "bg-size" || type === "length" || type === "size") return [decl("mask-size", value)];
    return [decl("mask-image", value)];
  });
}

const KEYWORDS: Array<[string, string, string]> = [
  ["mask-add", "mask-composite", "add"],
  ["mask-subtract", "mask-composite", "subtract"],
  ["mask-intersect", "mask-composite", "intersect"],
  ["mask-exclude", "mask-composite", "exclude"],
  ["mask-alpha", "mask-mode", "alpha"],
  ["mask-luminance", "mask-mode", "luminance"],
  ["mask-match", "mask-mode", "match-source"],
  ["mask-type-alpha", "mask-type", "alpha"],
  ["mask-type-luminance", "mask-type", "luminance"],
  ["mask-auto", "mask-size", "auto"],
  ["mask-cover", "mask-size", "cover"],
  ["mask-contain", "mask-size", "contain"],
  ["mask-top", "mask-position", "top"],
  ["mask-top-left", "mask-position", "left top"],
  ["mask-top-right", "mask-position", "right top"],
  ["mask-bottom", "mask-position", "bottom"],
  ["mask-bottom-left", "mask-position", "left bottom"],
  ["mask-bottom-right", "mask-position", "right bottom"],
  ["mask-left", "mask-position", "left"],
  ["mask-right", "mask-position", "right"],
  ["mask-center", "mask-position", "center"],
  ["mask-repeat", "mask-repeat", "repeat"],
  ["mask-no-repeat", "mask-repeat", "no-repeat"],
  ["mask-repeat-x", "mask-repeat", "repeat-x"],
  ["mask-repeat-y", "mask-repeat", "repeat-y"],
  ["mask-repeat-round", "mask-repeat", "round"],
  ["mask-repeat-space", "mask-repeat", "space"],
  ["mask-no-clip", "mask-clip", "no-clip"],
  ["mask-circle", "--tw-mask-radial-shape", "circle"],
  ["mask-ellipse", "--tw-mask-radial-shape", "ellipse"],
];

const BOXES = ["border", "padding", "content", "fill", "stroke", "view"];
const RADIAL_SIZES = ["closest-side", "farthest-side", "closest-corner", "farthest-corner"];
const RADIAL_POSITIONS = ["top", "top-left", "top-right", "bottom", "bottom-left", "bottom-right", "left", "right", "center"];

/** Single-declaration keywords, and the arbitrary-only `mask-size-*`, `mask-position-*` and `mask-radial-at-*`. */
function maskKeywords({ u, staticUtility, resolve }: Kit): void {
  for (const [name, property, value] of KEYWORDS) staticUtility(name, [[property, value]]);
  for (const box of BOXES) {
    staticUtility(`mask-clip-${box}`, [["mask-clip", `${box}-box`]]);
    staticUtility(`mask-origin-${box}`, [["mask-origin", `${box}-box`]]);
  }
  for (const size of RADIAL_SIZES) staticUtility(`mask-radial-${size}`, [["--tw-mask-radial-size", size]]);
  for (const at of RADIAL_POSITIONS) staticUtility(`mask-radial-at-${at}`, [["--tw-mask-radial-position", at.replace("-", " ")]]);
  for (const [root, property] of [
    ["mask-size", "mask-size"],
    ["mask-position", "mask-position"],
    ["mask-radial-at", "--tw-mask-radial-position"],
  ]) {
    u.functional(root, (c) => {
      const value = c.value?.kind === "arbitrary" ? resolve(c, {}) : null;
      return value === null ? null : [decl(property, value)];
    });
  }
}

/** The @property registrations Tailwind makes for the gradient masks. */
function registerProperties({ u }: Kit): void {
  for (const kind of ["linear", "radial", "conic"]) u.property(`--tw-mask-${kind}`, "*", WHITE);
  for (const edge of ["left", "right", "bottom", "top"]) {
    u.property(`--tw-mask-${edge}`, "*", WHITE);
    u.property(`--tw-mask-${edge}-from-position`, "*", "0%");
    u.property(`--tw-mask-${edge}-to-position`, "*", "100%");
    u.property(`--tw-mask-${edge}-from-color`, "*", "black");
    u.property(`--tw-mask-${edge}-to-color`, "*", "transparent");
  }
  for (const kind of ["linear", "radial", "conic"]) {
    if (kind !== "radial") u.property(`--tw-mask-${kind}-position`, "*", "0deg");
    u.property(`--tw-mask-${kind}-from-position`, "*", "0%");
    u.property(`--tw-mask-${kind}-to-position`, "*", "100%");
    u.property(`--tw-mask-${kind}-from-color`, "*", "black");
    u.property(`--tw-mask-${kind}-to-color`, "*", "transparent");
  }
  u.property("--tw-mask-radial-shape", "*", "ellipse");
  u.property("--tw-mask-radial-size", "*", "farthest-corner");
  u.property("--tw-mask-radial-position", "*", "center");
}

/** `--spacing(n)` as Tailwind prints it once folded: `0px`, `var(--spacing)`, else a calc. */
function spacing(multiplier: string): string {
  if (multiplier === "0") return "0px";
  if (multiplier === "1") return "var(--spacing)";
  return `calc(var(--spacing) * ${multiplier})`;
}

/** Resolves a gradient stop the way Tailwind's `maskStopUtility` does: a colour, else a position. */
function stopValue(kit: Kit, c: Functional, build: StopBuild): Output | null {
  if (!c.value || c.negative) return null;
  if (c.value.kind === "arbitrary") {
    const value = c.value.value;
    const type = c.value.dataType ?? inferDataType(value, ["length", "percentage", "color"]);
    if (type === "color") return kit.color(c, STOP_COLOR_KEYS, (color) => build("color", color));
    if (c.modifier) return null;
    if (type === "percentage" && !isPositiveInteger(value.slice(0, -1))) return null;
    return build("position", value);
  }
  const colored = kit.color(c, STOP_COLOR_KEYS, (color) => build("color", color));
  if (colored) return colored;
  if (c.modifier) return null;
  const named = c.value.value;
  const type = inferDataType(named, ["number", "percentage"]);
  if (type === "number") {
    if (!kit.theme.get("--spacing") || !isSpacingMultiplier(named)) return null;
    return build("position", spacing(named));
  }
  if (type === "percentage" && isPositiveInteger(named.slice(0, -1))) return build("position", named);
  return null;
}

const stopUtility = (kit: Kit, root: string, build: StopBuild) => kit.u.functional(root, (c) => stopValue(kit, c, build));

const EDGE_AXES: Array<[string, string[]]> = [
  ["x", ["right", "left"]],
  ["y", ["top", "bottom"]],
  ["t", ["top"]],
  ["r", ["right"]],
  ["b", ["bottom"]],
  ["l", ["left"]],
];

/** `mask-{x,y,t,r,b,l}-{from,to}-*`: one linear gradient per edge, intersected. */
function edgeMasks(kit: Kit): void {
  for (const [axis, edges] of EDGE_AXES) {
    for (const stop of ["from", "to"]) {
      stopUtility(kit, `mask-${axis}-${stop}`, (kind, value) => [
        decl("mask-image", MASK_IMAGE),
        decl("mask-composite", "intersect"),
        decl("--tw-mask-linear", "var(--tw-mask-left), var(--tw-mask-right), var(--tw-mask-bottom), var(--tw-mask-top)"),
        ...edges.flatMap((edge) => [
          decl(
            `--tw-mask-${edge}`,
            `linear-gradient(to ${edge}, var(--tw-mask-${edge}-from-color) var(--tw-mask-${edge}-from-position), var(--tw-mask-${edge}-to-color) var(--tw-mask-${edge}-to-position))`,
          ),
          decl(`--tw-mask-${edge}-${stop}-${kind}`, value),
        ]),
      ]);
    }
  }
}

/** The `from-*` and `to-*` stops shared by linear, radial and conic masks. */
function gradientStops(kit: Kit, kind: string, fn: string, stops: string): void {
  for (const stop of ["from", "to"]) {
    stopUtility(kit, `mask-${kind}-${stop}`, (type, value) => [
      decl("mask-image", MASK_IMAGE),
      decl("mask-composite", "intersect"),
      decl(`--tw-mask-${kind}-stops`, stops),
      decl(`--tw-mask-${kind}`, `${fn}(var(--tw-mask-${kind}-stops))`),
      decl(`--tw-mask-${kind}-${stop}-${type}`, value),
    ]);
  }
}

const stopList = (kind: string, lead: string) =>
  `${lead}, var(--tw-mask-${kind}-from-color) var(--tw-mask-${kind}-from-position), var(--tw-mask-${kind}-to-color) var(--tw-mask-${kind}-to-position)`;

/** A bare angle: `45` is `calc(1deg * 45)`, with 0 and 1 written plainly. */
function angle(value: string, negative: boolean): string | null {
  if (!isPositiveInteger(value)) return null;
  if (value === "0") return "0deg";
  if (value === "1") return negative ? "-1deg" : "1deg";
  return `calc(1deg * ${negative ? "-" : ""}${value})`;
}

/** `mask-linear-*` and `mask-conic-*`: an angle, plus their stops. */
function angleMask(kit: Kit, kind: "linear" | "conic", fn: string, lead: string): void {
  kit.u.functional(`mask-${kind}`, (c) => {
    if (!c.value || c.modifier) return null;
    const value = c.value.kind === "arbitrary" ? kit.negate(c.value.value, c.negative) : angle(c.value.value, c.negative);
    if (value === null) return null;
    return [
      decl("mask-image", MASK_IMAGE),
      decl("mask-composite", "intersect"),
      decl(`--tw-mask-${kind}`, `${fn}(var(--tw-mask-${kind}-stops, var(--tw-mask-${kind}-position)))`),
      decl(`--tw-mask-${kind}-position`, value),
    ];
  });
  gradientStops(kit, kind, fn, stopList(kind, lead));
}

/** `mask-radial-[size]` sets the size (or the whole gradient), plus the radial stops. */
function radialMask(kit: Kit): void {
  kit.u.functional("mask-radial", (c) => {
    const value = c.value?.kind === "arbitrary" ? kit.resolve(c, {}) : null;
    if (value === null) return null;
    return [
      decl("mask-image", MASK_IMAGE),
      decl("mask-composite", "intersect"),
      decl("--tw-mask-radial", "radial-gradient(var(--tw-mask-radial-stops, var(--tw-mask-radial-size)))"),
      decl("--tw-mask-radial-size", value),
    ];
  });
  const lead = "var(--tw-mask-radial-shape) var(--tw-mask-radial-size) at var(--tw-mask-radial-position)";
  gradientStops(kit, "radial", "radial-gradient", stopList("radial", lead));
}
