import { atRule, decl, rule } from "../css";
import type { Kit } from "./kit";
import { CLOSED, EASE_OUT, holdOnPage, SAFE } from "./whirlwind-motion";

const DURATION = "200ms";
const FOLDED = [decl("grid-template-rows", "0fr"), decl("opacity", "0")];

/**
 * Fold: opens and closes to whatever height the content has. A grid row can go
 * from 0fr to 1fr in every browser, where height cannot reach auto.
 */
export function whirlwindFold(kit: Kit): void {
  kit.u.static("fold", () => [
    decl("display", "grid"),
    decl("grid-template-rows", "1fr"),
    decl("grid-template-columns", "minmax(0, 1fr)"),
    // The margin leaves room for a focus ring at the edge.
    rule("& > *", [decl("min-height", "0"), decl("overflow", "clip"), decl("overflow-clip-margin", "0.25rem")]),
    rule(CLOSED, FOLDED),
    atRule("media", SAFE, [
      decl("transition-property", "grid-template-rows, opacity, display, overlay"),
      decl("transition-behavior", "allow-discrete"),
      decl("transition-duration", `var(--tw-duration, ${DURATION})`),
      decl("transition-timing-function", `var(--tw-ease, ${EASE_OUT})`),
      atRule("starting-style", "", FOLDED),
      rule("&[data-closed][data-enter]", FOLDED),
      holdOnPage(DURATION),
    ]),
  ]);
}
