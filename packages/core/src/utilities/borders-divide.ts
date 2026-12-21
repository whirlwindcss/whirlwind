import { decl, rule } from "../css";
import { type ColorTools, functionalUtility, isPositiveInteger } from "./effects-color";
import type { Kit } from "./kit";
import type { Output } from "./registry";

const CHILDREN = ":where(& > :not(:last-child))";

/**
 * divide-x / divide-y: borders between children, reversible, with their own
 * style and colour. The `--tw-sort` hints order them as Tailwind does.
 */
export function divide(kit: Kit, tools: ColorTools): void {
  const { u, theme } = kit;
  const defaultWidth = theme.get("--default-border-width") ?? "1px";
  const bare = (value: string) => (isPositiveInteger(value) ? `${value}px` : null);

  const axes = [
    { axis: "x", styles: ["border-inline-style"], start: "border-inline-start-width", end: "border-inline-end-width" },
    { axis: "y", styles: ["border-bottom-style", "border-top-style"], start: "border-top-width", end: "border-bottom-width" },
  ] as const;
  for (const { axis, styles, start, end } of axes) {
    const reverse = `--tw-divide-${axis}-reverse`;
    u.property(reverse, "*", "0");
    functionalUtility(kit, `divide-${axis}`, {
      themeKeys: ["--divide-width", "--border-width"],
      defaultValue: defaultWidth,
      bare,
      handle: (value): Output => [
        rule(CHILDREN, [
          decl("--tw-sort", `divide-${axis}-width`),
          decl(reverse, "0"),
          ...styles.map((style) => decl(style, "var(--tw-border-style)")),
          decl(start, `calc(${value} * var(${reverse}))`),
          decl(end, `calc(${value} * calc(1 - var(${reverse})))`),
        ]),
      ],
    });
    u.static(`divide-${axis}-reverse`, () => [rule(CHILDREN, [decl(reverse, "1")])]);
  }

  for (const style of ["solid", "dashed", "dotted", "double", "none"]) {
    u.static(`divide-${style}`, () => [
      rule(CHILDREN, [decl("--tw-sort", "divide-style"), decl("--tw-border-style", style), decl("border-style", style)]),
    ]);
  }

  const colored = (value: string): Output => [rule(CHILDREN, [decl("--tw-sort", "divide-color"), decl("border-color", value)])];
  u.functional("divide", (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") {
      const color = tools.asColor(c.value.value, c.modifier);
      return color === null ? null : colored(color);
    }
    const color = tools.themeColor(c, ["--divide-color", "--border-color", "--color"]);
    return color ? colored(color) : null;
  });
}
