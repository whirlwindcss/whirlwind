import type { Theme } from "../theme";
import { backgrounds } from "./backgrounds";
import { borders } from "./borders";
import { effects } from "./effects";
import { interactivity } from "./interactivity";
import { createKit } from "./kit";
import { layout } from "./layout";
import { masks } from "./masks";
import { motion } from "./motion";
import { Utilities } from "./registry";
import { scroll } from "./scroll";
import { transforms } from "./transforms";
import { typography } from "./typography";
import { whirlwindMotion } from "./whirlwind-motion";

export { type Output, propertyRules, Utilities } from "./registry";

/**
 * The utility catalog. Output is kept identical to Tailwind CSS v4 wherever
 * Tailwind defines the class, so swapping engines changes nothing. Families
 * register in this order, which matters when two share a root (`text-lg`
 * is a size, `text-red-500` a colour).
 */
export function createUtilities(theme: Theme): Utilities {
  const u = new Utilities();
  const kit = createKit(theme, u);
  layout(kit);
  typography(kit);
  backgrounds(kit);
  borders(kit);
  effects(kit);
  motion(kit);
  transforms(kit);
  interactivity(kit);
  scroll(kit);
  masks(kit);
  // Whirlwind's own utilities register last, after every Tailwind family.
  const before = u.names();
  const tailwind = new Set([...before.statics, ...before.roots]);
  whirlwindMotion(kit);
  const { statics, roots } = u.names();
  for (const name of [...statics, ...roots]) if (!tailwind.has(name)) u.additions.add(name);
  return u;
}
