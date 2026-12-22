import { parseCandidate } from "../../../packages/core/src/candidate";
import { compile } from "../../../packages/core/src/compile";
import { type Node, print } from "../../../packages/core/src/css";
import type { Theme } from "../../../packages/core/src/theme";
import { backgrounds } from "../../../packages/core/src/utilities/backgrounds";
import { borders } from "../../../packages/core/src/utilities/borders";
import { effects } from "../../../packages/core/src/utilities/effects";
import { interactivity } from "../../../packages/core/src/utilities/interactivity";
import { createKit, type Kit } from "../../../packages/core/src/utilities/kit";
import { layout } from "../../../packages/core/src/utilities/layout";
import { masks } from "../../../packages/core/src/utilities/masks";
import { motion } from "../../../packages/core/src/utilities/motion";
import { Utilities } from "../../../packages/core/src/utilities/registry";
import { scroll } from "../../../packages/core/src/utilities/scroll";
import { transforms } from "../../../packages/core/src/utilities/transforms";
import { typography } from "../../../packages/core/src/utilities/typography";
import { whirlwindMotion } from "../../../packages/core/src/utilities/whirlwind-motion";

/**
 * The class reference, read out of the engine itself: each family registers
 * its utilities, and every class listed is printed by the code that compiles it.
 */
type Family = {
  slug: string;
  title: string;
  intro: string /** Everyday classes for the overview. */;
  samples: string[];
  register: (kit: Kit) => void;
};

export const FAMILIES: Family[] = [
  {
    slug: "whirlwind-motion",
    title: "Whirlwind motion",
    intro: "Springs, entrances, exits, press and stagger. These are Whirlwind’s own, and Tailwind does not have them.",
    samples: ["enter-fade", "exit-scale", "press", "stagger-30", "spring-bouncy"],
    register: whirlwindMotion,
  },
  {
    slug: "layout",
    title: "Layout and sizing",
    intro: "Display, position, flexbox, grid, spacing and size.",
    samples: ["flex", "grid-cols-3", "p-4", "w-full", "absolute"],
    register: layout,
  },
  {
    slug: "typography",
    title: "Typography",
    intro: "Font, size, weight, spacing, decoration and wrapping.",
    samples: ["text-lg", "font-bold", "leading-6", "truncate", "text-sky-500"],
    register: typography,
  },
  {
    slug: "backgrounds",
    title: "Backgrounds",
    intro: "Background color, image, position and gradients.",
    samples: ["bg-sky-500", "bg-cover", "bg-linear-to-r", "from-sky-500"],
    register: backgrounds,
  },
  {
    slug: "borders",
    title: "Borders",
    intro: "Border width, color, style and radius, outlines and dividers.",
    samples: ["border", "rounded-lg", "divide-y", "outline-2"],
    register: borders,
  },
  {
    slug: "effects",
    title: "Effects and filters",
    intro: "Shadows, rings, opacity, blend modes, filters and backdrop filters.",
    samples: ["shadow-lg", "opacity-50", "ring-2", "blur-sm"],
    register: effects,
  },
  {
    slug: "transitions",
    title: "Transitions and animation",
    intro: "Transition properties, duration, easing, delay and keyframe animations.",
    samples: ["transition", "duration-200", "ease-out-quint", "animate-spin"],
    register: motion,
  },
  {
    slug: "transforms",
    title: "Transforms",
    intro: "Translate, scale, rotate, skew and perspective.",
    samples: ["scale-105", "rotate-45", "translate-x-4", "origin-top"],
    register: transforms,
  },
  {
    slug: "interactivity",
    title: "Interactivity",
    intro: "Cursor, selection, pointer events, form accents and SVG color.",
    samples: ["cursor-pointer", "select-none", "accent-sky-500", "fill-current"],
    register: interactivity,
  },
  {
    slug: "scroll",
    title: "Scroll",
    intro: "Scroll snapping, margin, padding and scrollbars.",
    samples: ["snap-x", "scroll-smooth", "scroll-mt-8"],
    register: scroll,
  },
  {
    slug: "masks",
    title: "Masks",
    intro: "Mask images, gradients, position and size.",
    samples: ["mask-cover", "mask-t-from-50%", "mask-radial-from-50%"],
    register: masks,
  },
];

/** Values to try on each root, plainest first. Only the ones the engine accepts are listed. */
const SAMPLES = [
  "snappy",
  "soft",
  "bouncy",
  "4",
  "2",
  "8",
  "sky-500",
  "1/2",
  "full",
  "lg",
  "sm",
  "bold",
  "sans",
  "50",
  "90",
  "200",
  "out",
  "spin",
  "tight",
  "square",
  "auto",
  "none",
  "30",
  "[10px]",
  "[0.3,400ms]",
];
/** Roots whose usual values the general samples would misrepresent. */
const SAMPLES_FOR: Record<string, string[]> = {
  stagger: ["30", "50", "[80ms]"],
  cycle: ["2000", "5000"],
  "scroll-drift": ["4", "8", "[10vh]"],
};
const EXAMPLES_PER_ROOT = 4;
const SPRING_CURVE = /linear\(([^)]{40})[^)]*\)/g;

export type ReferenceRow = { name: string; css: string };
export type ReferencePage = {
  slug: string;
  title: string;
  intro: string;
  samples: string[];
  fixed: ReferenceRow[];
  valued: { root: string; rows: ReferenceRow[] }[];
};

const withoutHints = (nodes: Node[]): Node[] =>
  nodes
    .filter((node) => !(node.kind === "decl" && node.property === "--tw-sort"))
    .map((node) => (node.kind === "rule" || node.kind === "at" ? { ...node, nodes: withoutHints(node.nodes) } : node));

function describe(name: string, utilities: Utilities): ReferenceRow | null {
  const candidate = parseCandidate(name, utilities);
  const nodes = candidate && utilities.build(candidate);
  if (!nodes?.length) return null;
  return { name, css: print(withoutHints(nodes)).trim().replace(SPRING_CURVE, "linear($1 …)") };
}

function examples(root: string, utilities: Utilities): ReferenceRow[] {
  const rows: ReferenceRow[] = [];
  for (const name of [root, ...(SAMPLES_FOR[root] ?? SAMPLES).map((value) => `${root}-${value}`)]) {
    if (utilities.hasStatic(name)) continue; // listed with the fixed classes
    const row = describe(name, utilities);
    if (row && !rows.some((other) => other.css === row.css || other.name === row.name)) rows.push(row);
    if (rows.length === EXAMPLES_PER_ROOT) break;
  }
  return rows;
}

export function buildReference(theme: Theme = compile('@import "@whirlwindcss/core";').theme): ReferencePage[] {
  return FAMILIES.map(({ slug, title, intro, samples, register }) => {
    const utilities = new Utilities();
    register(createKit(theme, utilities));
    const { statics, roots } = utilities.names();
    return {
      slug,
      title,
      intro,
      samples,
      fixed: statics.map((name) => describe(name, utilities)).filter((row) => row !== null),
      valued: roots.map((root) => ({ root, rows: examples(root, utilities) })).filter(({ rows }) => rows.length > 0),
    };
  });
}
