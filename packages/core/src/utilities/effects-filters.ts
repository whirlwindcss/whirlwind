import { segment } from "../candidate";
import { decl } from "../css";
import { type ColorTools, functionalUtility, inferType, isPositiveInteger, isQuarterMultiple, shadowAlpha } from "./effects-color";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

const FILTERS = ["blur", "brightness", "contrast", "grayscale", "hue-rotate", "invert", "saturate", "sepia", "drop-shadow"];
const BACKDROPS = ["blur", "brightness", "contrast", "grayscale", "hue-rotate", "invert", "opacity", "saturate", "sepia"];
const FILTER = FILTERS.map((name) => `var(--tw-${name}, )`).join(" ");
const BACKDROP = BACKDROPS.map((name) => `var(--tw-backdrop-${name}, )`).join(" ");

const percent = (value: string) => (isPositiveInteger(value) ? `${value}%` : null);
const degrees = (value: string) => (isPositiveInteger(value) ? `${value}deg` : null);

type FilterFunction = {
  name: string;
  bare: (value: string) => string | null;
  defaultValue?: string;
  negative?: boolean;
};

const FUNCTIONS: FilterFunction[] = [
  { name: "brightness", bare: percent },
  { name: "contrast", bare: percent },
  { name: "grayscale", bare: percent, defaultValue: "100%" },
  { name: "hue-rotate", bare: degrees, negative: true },
  { name: "invert", bare: percent, defaultValue: "100%" },
  { name: "saturate", bare: percent },
  { name: "sepia", bare: percent, defaultValue: "100%" },
];

function registerProperties(kit: Kit): void {
  for (const name of [
    "blur",
    "brightness",
    "contrast",
    "grayscale",
    "hue-rotate",
    "invert",
    "opacity",
    "saturate",
    "sepia",
    "drop-shadow",
  ]) {
    kit.u.property(`--tw-${name}`);
  }
  kit.u.property("--tw-drop-shadow-color");
  kit.u.property("--tw-drop-shadow-alpha", "<percentage>", "100%");
  kit.u.property("--tw-drop-shadow-size");
  for (const name of BACKDROPS) kit.u.property(`--tw-backdrop-${name}`);
}

const filterOut = (name: string, value: string): Output => [decl(`--tw-${name}`, value), decl("filter", FILTER)];
const backdropOut = (name: string, value: string): Output => [
  decl(`--tw-backdrop-${name}`, value),
  decl("-webkit-backdrop-filter", BACKDROP),
  decl("backdrop-filter", BACKDROP),
];

/**
 * Filters and backdrop filters. Each function sets its own variable and the
 * shared `filter` / `backdrop-filter` composes all of them, so `blur-sm
 * grayscale` stack. `filter-[...]` and `backdrop-filter-[...]` set it outright.
 */
export function filters(kit: Kit, tools: ColorTools): void {
  const { u } = kit;
  registerProperties(kit);

  u.functional("filter", (c) => {
    if (c.modifier || c.negative) return null;
    if (!c.value) return [decl("filter", FILTER)];
    if (c.value.kind === "arbitrary") return [decl("filter", c.value.value)];
    return c.value.value === "none" ? [decl("filter", "none")] : null;
  });
  u.functional("backdrop-filter", (c) => {
    if (c.modifier || c.negative) return null;
    if (!c.value) return [decl("-webkit-backdrop-filter", BACKDROP), decl("backdrop-filter", BACKDROP)];
    const value = c.value.kind === "arbitrary" ? c.value.value : c.value.value === "none" ? "none" : null;
    return value === null ? null : [decl("-webkit-backdrop-filter", value), decl("backdrop-filter", value)];
  });

  functionalUtility(kit, "blur", {
    themeKeys: ["--blur"],
    handle: (value) => filterOut("blur", `blur(${value})`),
    staticValues: { none: () => filterOut("blur", " ") },
  });
  functionalUtility(kit, "backdrop-blur", {
    themeKeys: ["--backdrop-blur", "--blur"],
    handle: (value) => backdropOut("blur", `blur(${value})`),
    staticValues: { none: () => backdropOut("blur", " ") },
  });

  for (const fn of FUNCTIONS) {
    functionalUtility(kit, fn.name, {
      themeKeys: [`--${fn.name}`],
      bare: fn.bare,
      defaultValue: fn.defaultValue,
      negative: fn.negative,
      handle: (value) => filterOut(fn.name, `${fn.name}(${value})`),
    });
    functionalUtility(kit, `backdrop-${fn.name}`, {
      themeKeys: [`--backdrop-${fn.name}`, `--${fn.name}`],
      bare: fn.bare,
      defaultValue: fn.defaultValue,
      negative: fn.negative,
      handle: (value) => backdropOut(fn.name, `${fn.name}(${value})`),
    });
  }
  functionalUtility(kit, "backdrop-opacity", {
    themeKeys: ["--backdrop-opacity", "--opacity"],
    bare: (value) => (isQuarterMultiple(value) ? `${value}%` : null),
    handle: (value) => backdropOut("opacity", `opacity(${value})`),
  });

  dropShadow(kit, tools);
}

/**
 * drop-shadow: a size (`drop-shadow-lg`, alpha with `/20`), a colour
 * (`drop-shadow-red-500/50`), `none`, or an arbitrary shadow or colour.
 */
function dropShadow(kit: Kit, tools: ColorTools): void {
  const { u, theme, withAlpha, staticUtility } = kit;
  const inject = (color: string) => `var(--tw-drop-shadow-color, ${color})`;
  const colored = (value: string): Output => [
    decl("--tw-drop-shadow-color", value === "inherit" ? value : withAlpha(value, "var(--tw-drop-shadow-alpha)")),
    decl("--tw-drop-shadow", "var(--tw-drop-shadow-size)"),
  ];
  const sized = (c: Functional, size: string, shadow: string | null): Output | null => {
    const alpha = shadowAlpha(c.modifier);
    if (c.modifier && !alpha) return null;
    return [
      ...(alpha ? [decl("--tw-drop-shadow-alpha", alpha)] : []),
      ...tools.dropShadowProperty("--tw-drop-shadow-size", size, alpha, inject),
      decl("--tw-drop-shadow", alpha || shadow === null ? "var(--tw-drop-shadow-size)" : shadow),
      decl("filter", FILTER),
    ];
  };
  /** The resolved shadow list, each wrapped, kept exactly as Tailwind splits it. */
  const wrapped = (resolved: string) =>
    segment(resolved, ",")
      .map((part) => `drop-shadow(${part})`)
      .join(" ");

  staticUtility("drop-shadow-none", [
    ["--tw-drop-shadow", " "],
    ["filter", FILTER],
  ]);
  u.functional("drop-shadow", (c) => {
    if (c.negative) return null;
    if (!c.value) {
      // `--drop-shadow` sits in Tailwind's inline reference theme, so it is inlined.
      const value = theme.get("--drop-shadow");
      return value === undefined ? null : sized(c, value, wrapped(value));
    }
    if (c.value.kind === "arbitrary") {
      const value = c.value.value;
      if ((c.value.dataType ?? inferType(value, ["color"])) === "color") {
        const color = tools.asColor(value, c.modifier);
        return color === null ? null : colored(color);
      }
      return sized(c, value, null);
    }
    const size = theme.get(`--drop-shadow-${c.value.value}`);
    const resolved = theme.resolve(c.value.value, ["--drop-shadow"]);
    if (size && resolved) return sized(c, size, wrapped(resolved));
    const color = tools.themeColor(c, ["--drop-shadow-color", "--color"]);
    return color ? colored(color) : null;
  });
}
