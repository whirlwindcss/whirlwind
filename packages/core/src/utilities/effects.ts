import { createColorTools, functionalUtility, isQuarterMultiple } from "./effects-color";
import { filters } from "./effects-filters";
import { rings, shadows } from "./effects-shadows";
import type { Kit } from "./kit";

const BLEND_MODES = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];

/**
 * Effects: opacity, blend modes, shadows, rings and filters. Output matches
 * Tailwind CSS v4 (ported from its utilities, MIT).
 */
export function effects(kit: Kit): void {
  const { one, staticUtility } = kit;
  const tools = createColorTools(kit);

  /** opacity: theme values, multiples of 0.25 as percentages, or arbitrary. */
  functionalUtility(kit, "opacity", {
    themeKeys: ["--opacity"],
    bare: (value) => (isQuarterMultiple(value) ? `${value}%` : null),
    handle: (value) => one("opacity", value),
  });

  /** mix-blend-* and bg-blend-*: one static per CSS blend mode. */
  for (const mode of BLEND_MODES) {
    staticUtility(`bg-blend-${mode}`, [["background-blend-mode", mode]]);
    staticUtility(`mix-blend-${mode}`, [["mix-blend-mode", mode]]);
  }
  staticUtility("mix-blend-plus-darker", [["mix-blend-mode", "plus-darker"]]);
  staticUtility("mix-blend-plus-lighter", [["mix-blend-mode", "plus-lighter"]]);

  shadows(kit, tools);
  rings(kit, tools);
  filters(kit, tools);
}
