import { atRule, decl, rule } from "../css";
import type { Kit } from "./kit";
import { SAFE } from "./whirlwind-motion";

const REVEAL = "@keyframes ww-reveal {\n  from {\n    opacity: 0;\n    translate: 0 var(--ww-reveal-distance, 0px);\n  }\n}";
const PROGRESS = "@keyframes ww-progress {\n  from {\n    scale: 0 1;\n  }\n}";
/** Printed pages do not scroll, so nothing may wait for it there. */
const SCREEN = "screen";

/** Motion that follows the scroll position, in CSS. A browser without scroll timelines shows the finished state. */
export function whirlwindScroll(kit: Kit): void {
  const { u } = kit;
  kit.theme.keyframes.set("ww-reveal", REVEAL);
  kit.theme.keyframes.set("ww-progress", PROGRESS);

  // Reveal: done once 8rem is in view, or all of something shorter, so it always finishes at the end of a page.
  u.static("scroll-reveal", () => [
    atRule("supports", "(animation-timeline: view())", [
      atRule("media", SCREEN, [
        decl("animation-name", "ww-reveal"),
        decl("animation-duration", "auto"),
        // The scrolling is the easing. A curve on top would finish before anyone sees it.
        decl("animation-timing-function", "linear"),
        decl("animation-fill-mode", "both"),
        decl("animation-timeline", "view()"),
        decl("animation-range", "entry 0% entry min(100%, 8rem)"),
        // Anything reached with the Tab key is shown at once.
        rule("&:focus-within", [decl("animation-name", "none")]),
        atRule("media", SAFE, [decl("--ww-reveal-distance", "1rem")]),
      ]),
    ]),
  ]);

  // Progress: a bar as wide as the part of the page that has been read.
  u.static("scroll-progress", () => [
    decl("transform-origin", "left"),
    rule("&:dir(rtl)", [decl("transform-origin", "right")]),
    decl("scale", "0 1"),
    atRule("supports", "(animation-timeline: scroll())", [
      decl("scale", "1 1"),
      decl("animation-name", "ww-progress"),
      decl("animation-duration", "auto"),
      decl("animation-timing-function", "linear"),
      decl("animation-fill-mode", "both"),
      decl("animation-timeline", "scroll(root)"),
    ]),
  ]);
}
