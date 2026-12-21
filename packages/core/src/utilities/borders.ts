import { atRule, decl } from "../css";
import { divide } from "./borders-divide";
import { type ColorTools, createColorTools, functionalUtility, inferType, isPositiveInteger, isQuarterMultiple } from "./effects-color";
import type { Kit } from "./kit";
import type { Output } from "./registry";

/** Each border side: its root and the logical or physical property stem. */
const SIDES: Array<[string, string]> = [
  ["border", "border"],
  ["border-x", "border-inline"],
  ["border-y", "border-block"],
  ["border-s", "border-inline-start"],
  ["border-e", "border-inline-end"],
  ["border-bs", "border-block-start"],
  ["border-be", "border-block-end"],
  ["border-t", "border-top"],
  ["border-r", "border-right"],
  ["border-b", "border-bottom"],
  ["border-l", "border-left"],
];

const RADII: Array<[string, string[]]> = [
  ["rounded", ["border-radius"]],
  ["rounded-s", ["border-start-start-radius", "border-end-start-radius"]],
  ["rounded-e", ["border-start-end-radius", "border-end-end-radius"]],
  ["rounded-t", ["border-top-left-radius", "border-top-right-radius"]],
  ["rounded-r", ["border-top-right-radius", "border-bottom-right-radius"]],
  ["rounded-b", ["border-bottom-right-radius", "border-bottom-left-radius"]],
  ["rounded-l", ["border-top-left-radius", "border-bottom-left-radius"]],
  ["rounded-ss", ["border-start-start-radius"]],
  ["rounded-se", ["border-start-end-radius"]],
  ["rounded-ee", ["border-end-end-radius"]],
  ["rounded-es", ["border-end-start-radius"]],
  ["rounded-tl", ["border-top-left-radius"]],
  ["rounded-tr", ["border-top-right-radius"]],
  ["rounded-br", ["border-bottom-right-radius"]],
  ["rounded-bl", ["border-bottom-left-radius"]],
];

/** Borders: sides, styles, radii, outlines, dividers and table borders. Output matches Tailwind CSS v4. */
export function borders(kit: Kit): void {
  const tools = createColorTools(kit);
  kit.u.property("--tw-border-style", "*", "solid");
  borderSides(kit, tools);
  for (const style of ["solid", "dashed", "dotted", "double", "hidden", "none"]) {
    kit.staticUtility(`border-${style}`, [
      ["--tw-border-style", style],
      ["border-style", style],
    ]);
  }
  radii(kit);
  outline(kit, tools);
  divide(kit, tools);
  tables(kit);
}

/**
 * border, border-x … border-l: a width (`border-2`, `border-[3px]`) or a
 * colour (`border-red-500/50`). A named value is tried as a colour first.
 */
function borderSides(kit: Kit, tools: ColorTools): void {
  const { u, theme } = kit;
  const defaultWidth = theme.get("--default-border-width") ?? "1px";
  for (const [root, stem] of SIDES) {
    const width = (value: string): Output => [decl(`${stem}-style`, "var(--tw-border-style)"), decl(`${stem}-width`, value)];
    const color = (value: string): Output => [decl(`${stem}-color`, value)];
    u.functional(root, (c) => {
      if (c.negative) return null;
      if (!c.value) return c.modifier ? null : width(defaultWidth);
      if (c.value.kind === "arbitrary") {
        const value = c.value.value;
        const type = c.value.dataType ?? inferType(value, ["color", "line-width", "length"]);
        if (type === "line-width" || type === "length") return c.modifier ? null : width(value);
        const colored = tools.asColor(value, c.modifier);
        return colored === null ? null : color(colored);
      }
      const themed = tools.themeColor(c, ["--border-color", "--color"]);
      if (themed) return color(themed);
      if (c.modifier) return null;
      const size = theme.resolve(c.value.value, ["--border-width"]) ?? (isPositiveInteger(c.value.value) ? `${c.value.value}px` : null);
      return size === null ? null : width(size);
    });
  }
}

/** rounded-*: theme radii, `none`, `full`, or arbitrary, per corner or side. */
function radii(kit: Kit): void {
  for (const [root, properties] of RADII) {
    const all = (value: string): Output => properties.map((property) => decl(property, value));
    functionalUtility(kit, root, {
      themeKeys: ["--radius"],
      handle: all,
      staticValues: { none: () => all("0"), full: () => all("calc(infinity * 1px)") },
    });
  }
}

/** outline: style keywords, a width (`outline-2`) or a colour; plus outline-offset. */
function outline(kit: Kit, tools: ColorTools): void {
  const { u, theme, staticUtility } = kit;
  u.property("--tw-outline-style", "*", "solid");
  u.static("outline-hidden", () => [
    decl("--tw-outline-style", "none"),
    decl("outline-style", "none"),
    atRule("media", "(forced-colors: active)", [decl("outline", "2px solid transparent"), decl("outline-offset", "2px")]),
  ]);
  for (const style of ["none", "solid", "dashed", "dotted", "double"]) {
    staticUtility(`outline-${style}`, [
      ["--tw-outline-style", style],
      ["outline-style", style],
    ]);
  }

  const width = (value: string): Output => [decl("outline-style", "var(--tw-outline-style)"), decl("outline-width", value)];
  u.functional("outline", (c) => {
    if (c.negative) return null;
    if (!c.value) return c.modifier ? null : width(theme.get("--default-outline-width") ?? "1px");
    if (c.value.kind === "arbitrary") {
      const value = c.value.value;
      const type = c.value.dataType ?? inferType(value, ["color", "length", "number", "percentage"]);
      if (type === "length" || type === "number" || type === "percentage") return c.modifier ? null : width(value);
      const colored = tools.asColor(value, c.modifier);
      return colored === null ? null : [decl("outline-color", colored)];
    }
    const themed = tools.themeColor(c, ["--outline-color", "--color"]);
    if (themed) return [decl("outline-color", themed)];
    if (c.modifier) return null;
    const size = theme.resolve(c.value.value, ["--outline-width"]) ?? (isPositiveInteger(c.value.value) ? `${c.value.value}px` : null);
    return size === null ? null : width(size);
  });

  functionalUtility(kit, "outline-offset", {
    themeKeys: ["--outline-offset"],
    negative: true,
    bare: (value) => (isPositiveInteger(value) ? `${value}px` : null),
    handle: (value) => [decl("outline-offset", value)],
  });
}

/** `--spacing(n)` as Tailwind folds it: `0px`, `var(--spacing)`, or a calc(). */
const spacingValue = (value: string) => (value === "0" ? "0px" : value === "1" ? "var(--spacing)" : `calc(var(--spacing) * ${value})`);

/** border-collapse and border-spacing for tables. */
function tables(kit: Kit): void {
  const { u, theme, staticUtility } = kit;
  staticUtility("border-collapse", [["border-collapse", "collapse"]]);
  staticUtility("border-separate", [["border-collapse", "separate"]]);
  u.property("--tw-border-spacing-x", "<length>", "0");
  u.property("--tw-border-spacing-y", "<length>", "0");

  const spacing = "var(--tw-border-spacing-x) var(--tw-border-spacing-y)";
  const families: Array<[string, string[]]> = [
    ["border-spacing", ["--tw-border-spacing-x", "--tw-border-spacing-y"]],
    ["border-spacing-x", ["--tw-border-spacing-x"]],
    ["border-spacing-y", ["--tw-border-spacing-y"]],
  ];
  for (const [root, variables] of families) {
    const handle = (value: string): Output => [...variables.map((variable) => decl(variable, value)), decl("border-spacing", spacing)];
    u.static(`${root}-px`, () => handle("1px"));
    functionalUtility(kit, root, {
      themeKeys: ["--border-spacing", "--spacing"],
      defaultValue: null,
      bare: (value) => (theme.get("--spacing") && isQuarterMultiple(value) ? spacingValue(value) : null),
      handle,
    });
  }
}
