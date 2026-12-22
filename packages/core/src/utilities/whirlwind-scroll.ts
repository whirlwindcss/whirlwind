import { atRule, decl, type Node, rule } from "../css";
import type { Kit } from "./kit";
import { SAFE } from "./whirlwind-motion";

const REVEAL = "@keyframes ww-reveal {\n  from {\n    opacity: 0;\n    translate: 0 var(--ww-reveal-distance, 0px);\n  }\n}";
const PROGRESS = "@keyframes ww-progress {\n  from {\n    scale: 0 1;\n  }\n}";
const DRIFT =
  "@keyframes ww-drift {\n  from {\n    translate: 0 var(--ww-drift);\n  }\n  to {\n    translate: 0 calc(var(--ww-drift) * -1);\n  }\n}";
const HIGHLIGHT = "@keyframes ww-highlight {\n  from {\n    opacity: var(--ww-highlight-from, 0.15);\n  }\n}";
const AWAY = "@keyframes ww-away {\n  to {\n    opacity: 0;\n    translate: 0 var(--ww-away-distance, 0px);\n  }\n}";
/** Printed pages do not scroll, so nothing may wait for it there. */
const SCREEN = "screen";

/** An animation driven by where the element is on screen, over the part of its way named by `range`. */
const onView = (keyframes: string, range: string): Node[] => [
  decl("animation-name", keyframes),
  decl("animation-duration", "auto"),
  // The scrolling is the easing. A curve on top would finish before anyone sees it.
  decl("animation-timing-function", "linear"),
  decl("animation-fill-mode", "both"),
  decl("animation-timeline", "view()"),
  decl("animation-range", range),
];
/** Anything reached with the Tab key is shown at once. A click changes nothing. */
const shownWithFocus = rule("&:is(:focus-visible, :has(:focus-visible))", [decl("animation-name", "none")]);
const whereSupported = (nodes: Node[]): Node => atRule("supports", "(animation-timeline: view())", [atRule("media", SCREEN, nodes)]);

/** Motion that follows the scroll position, in CSS. A browser without scroll timelines shows the finished state. */
export function whirlwindScroll(kit: Kit): void {
  const { u } = kit;
  // Phones only fade. They scroll first and move things afterwards, so anything that moves with the page shakes under the finger.
  const moves = `${SAFE} and (pointer: fine)`;
  kit.theme.keyframes.set("ww-reveal", REVEAL);
  kit.theme.keyframes.set("ww-progress", PROGRESS);
  kit.theme.keyframes.set("ww-drift", DRIFT);
  kit.theme.keyframes.set("ww-highlight", HIGHLIGHT);
  kit.theme.keyframes.set("ww-away", AWAY);

  // Reveal: done once 8rem is in view, or all of something shorter, so it always finishes at the end of a page.
  u.static("scroll-reveal", () => [
    whereSupported([
      ...onView("ww-reveal", "entry 0% entry min(100%, 8rem)"),
      shownWithFocus,
      atRule("media", moves, [decl("--ww-reveal-distance", "1rem")]),
    ]),
  ]);

  // Highlight: dim below the middle of the screen, lit from there on. It needs the page to go on below it.
  u.static("scroll-highlight", () => [whereSupported([...onView("ww-highlight", "cover 15% cover 40%"), shownWithFocus])]);

  // Away: sinks and fades as it leaves at the top, so what follows can pass over it.
  u.static("scroll-away", () => [
    whereSupported([
      ...onView("ww-away", "exit 0% exit 90%"),
      shownWithFocus,
      atRule("media", moves, [decl("--ww-away-distance", "6rem")]),
    ]),
  ]);

  // Drift: a little ahead of the page or behind it. In place when it is in the middle of the screen.
  u.functional("scroll-drift", (c) => {
    const distance = kit.resolve(c, { themeKeys: ["--spacing"], spacing: true, negative: true });
    if (distance === null) return null;
    return [whereSupported([atRule("media", moves, [decl("--ww-drift", distance), ...onView("ww-drift", "cover 0% cover 100%")])])];
  });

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
