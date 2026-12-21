import { atRule, decl } from "../css";
import type { Kit } from "./kit";
import type { Functional } from "./registry";

type SpacingOptions = { negative?: boolean; fractions?: boolean; named?: Record<string, string> };

/**
 * A value the way Tailwind's `spacingUtility` resolves it: `px` is `1px`
 * (`-px` is `-1px` when negatives are allowed), then named values, the
 * theme keys, and finally a bare multiple of `--spacing`.
 */
export function spacingValue(kit: Kit, c: Functional, themeKeys: string[], options: SpacingOptions = {}): string | null {
  if (c.value?.kind === "named" && c.value.value === "px" && !c.modifier) {
    if (!c.negative) return "1px";
    return options.negative ? "-1px" : null;
  }
  return kit.resolve(c, { themeKeys, spacing: true, ...options });
}

/** Sorts breakpoints like Tailwind: grouped by unit (or function name), then by number. */
export function compareBreakpoints(a: string, z: string): number {
  if (a === z) return 0;
  const bucket = (value: string) => (value.includes("(") ? value.slice(0, value.indexOf("(")) : value.replace(/[\d.]+/g, ""));
  const [aBucket, zBucket] = [bucket(a), bucket(z)];
  if (aBucket !== zBucket) return aBucket < zBucket ? -1 : 1;
  const order = Number.parseFloat(a) - Number.parseFloat(z);
  if (Number.isNaN(order)) return a < z ? -1 : 1;
  return order;
}

type Axis = "inline" | "block";
const LOGICAL: Array<[string, string, string[], Axis]> = [
  ["inline", "inline-size", ["--spacing", "--container"], "inline"],
  ["min-inline", "min-inline-size", ["--spacing", "--container"], "inline"],
  ["max-inline", "max-inline-size", ["--spacing", "--container"], "inline"],
  ["block", "block-size", ["--spacing"], "block"],
  ["min-block", "min-block-size", ["--spacing"], "block"],
  ["max-block", "max-block-size", ["--spacing"], "block"],
];

/** The keyword values a logical size accepts, per Tailwind's static list. */
function logicalNamed(root: string, axis: Axis): Record<string, string> {
  const common = { full: "100%", min: "min-content", max: "max-content", fit: "fit-content" };
  const viewport: Record<string, string> =
    axis === "inline"
      ? { svw: "100svw", lvw: "100lvw", dvw: "100dvw", screen: "100vw" }
      : { svh: "100svh", lvh: "100lvh", dvh: "100dvh", screen: "100vh", lh: "1lh" };
  const edge: Record<string, string> = root.startsWith("max-") ? { none: "none" } : { auto: "auto" };
  return { ...common, ...viewport, ...edge };
}

/**
 * Logical sizing: `inline-*`, `block-*` and their `min-`/`max-` forms map to
 * `inline-size`, `block-size` and friends, with spacing and fractions.
 */
export function logicalSizing(kit: Kit): void {
  for (const [root, property, themeKeys, axis] of LOGICAL) {
    const named = logicalNamed(root, axis);
    kit.u.functional(root, (c) => {
      const value = spacingValue(kit, c, themeKeys, { fractions: true, named });
      return value === null ? null : [decl(property, value)];
    });
  }
}

/**
 * `container`: full width, capped at each breakpoint from the theme, in
 * ascending order, as nested media queries.
 */
export function container(kit: Kit): void {
  kit.u.static("container", () => {
    const breakpoints = [...kit.theme.values]
      .filter(([name]) => /^--breakpoint-[^-]/.test(name) && !name.slice(2).includes("--"))
      .map(([, value]) => value)
      .sort(compareBreakpoints);
    return [
      decl("--tw-sort", "--tw-container-component"),
      decl("width", "100%"),
      ...breakpoints.map((breakpoint) => atRule("media", `(width >= ${breakpoint})`, [decl("max-width", breakpoint)])),
    ];
  });
}
