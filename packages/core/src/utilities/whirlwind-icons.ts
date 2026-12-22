import { atRule, decl, type Node, rule } from "../css";
import type { Kit } from "./kit";
import { followsButton, SAFE } from "./whirlwind-motion";

/** Lines already on screen turn into something else, so they speed up and slow down. */
const EASE_IN_OUT = "cubic-bezier(0.645, 0.045, 0.355, 1)";
const THICKNESS = "var(--ww-line, 2px)";

/** An icon made of two lines. `before` and `after` say how each one follows --ww-morph. */
const twoLines = (width: string, before: Node[], after: Node[]): Node[] => [
  decl("display", "inline-grid"),
  decl("place-items", "center"),
  decl("width", "1.25rem"),
  decl("height", "1.25rem"),
  ...followsButton(),
  rule("&::before, &::after", [
    decl("content", '""'),
    decl("grid-area", "1 / 1"),
    decl("width", width),
    decl("height", THICKNESS),
    decl("border-radius", THICKNESS),
    decl("background-color", "currentColor"),
    // Keeps the icon visible when the system replaces every color.
    atRule("media", "(forced-colors: active)", [decl("background-color", "CanvasText")]),
    atRule("media", SAFE, [
      decl("transition-property", "translate, rotate"),
      decl("transition-duration", "var(--ww-morph-duration, 200ms)"),
      decl("transition-timing-function", EASE_IN_OUT),
    ]),
  ]),
  rule("&::before", before),
  rule("&::after", after),
];

export function whirlwindIcons(kit: Kit): void {
  const { u } = kit;
  // Menu: two lines that cross into an X.
  u.static("morph-menu", () =>
    twoLines(
      "100%",
      [decl("translate", "0 calc((1 - var(--ww-morph, 0)) * -4px)"), decl("rotate", "calc(var(--ww-morph, 0) * 45deg)")],
      [decl("translate", "0 calc((1 - var(--ww-morph, 0)) * 4px)"), decl("rotate", "calc(var(--ww-morph, 0) * -45deg)")],
    ),
  );
  // Plus: the upright line turns until it lies on the flat one, which makes a minus.
  u.static("morph-plus", () => twoLines("70%", [], [decl("rotate", "calc(90deg + var(--ww-morph, 0) * 90deg)")]));
  // Spin: goes with morph, and turns the icons as they swap.
  u.static("morph-spin", () => [
    atRule("media", SAFE, [
      rule("& > *", [decl("transition-property", "opacity, scale, filter, rotate")]),
      rule("& > :first-child", [decl("rotate", "calc(var(--ww-morph, 0) * 90deg)")]),
      rule("& > :nth-child(2)", [decl("rotate", "calc((1 - var(--ww-morph, 0)) * -90deg)")]),
    ]),
  ]);
}
