import { parseCandidate } from "../candidate";
import { type AtRule, atRule, type Node, print } from "../css";
import { Theme } from "../theme";
import { createUtilities, propertyRules, type Utilities } from "../utilities/index";
import { SPRINGS } from "./spring";

/**
 * Whirlwind's motion classes as a stylesheet that Tailwind CSS v4 can read, for
 * projects that keep Tailwind. It is worked out from the same utilities the
 * engine uses, so there is one place to change a class.
 */

/** A number nobody writes. Wherever it ends up in a class is where Tailwind should put the real one. */
const STAND_IN = "7919";
const MILLISECONDS = { written: `${STAND_IN}ms`, reads: ["calc(--value(integer) * 1ms)", "--value([*])"] };
const DISTANCE = {
  written: `calc(var(--spacing) * ${STAND_IN})`,
  reads: ["--spacing(--value(number))", "--value(--spacing-*)", "--value([*])"],
};
const NEGATIVE_DISTANCE = {
  written: `calc(var(--spacing) * -${STAND_IN})`,
  reads: DISTANCE.reads.map((value) => `calc(${value} * -1)`),
};

type Slot = typeof MILLISECONDS;
const SLOTS: Record<string, Slot> = {
  stagger: MILLISECONDS,
  cycle: MILLISECONDS,
  "enter-distance": DISTANCE,
  "exit-distance": DISTANCE,
  "scroll-drift": DISTANCE,
  "-scroll-drift": NEGATIVE_DISTANCE,
};
const PRESETS = Object.keys(SPRINGS).map((name) => (name === "DEFAULT" ? "spring" : `spring-${name}`));
/** Values with a name of their own, which Tailwind reads as classes of their own. */
const NAMED = ["cycle", "enter-distance-full", "exit-distance-full", ...PRESETS];
/** Tailwind registers these for its own classes only, and ours set them too. */
const REGISTERED = ["--tw-duration", "--tw-ease"];

function rulesFor(name: string, utilities: Utilities): Node[] {
  const candidate = parseCandidate(name, utilities);
  const nodes = candidate && utilities.build(candidate);
  if (!nodes) throw new Error(`${name} has no CSS to give to Tailwind`);
  return nodes;
}

/** Each declaration with the stand-in, once for every way Tailwind may read a value. It drops the ones that do not fit. */
function open(nodes: Node[], slot: Slot): Node[] {
  return nodes.flatMap((node): Node[] => {
    if (node.kind === "raw") return [node];
    if (node.kind !== "decl") return [{ ...node, nodes: open(node.nodes, slot) }];
    if (!node.value.includes(slot.written)) return [node];
    return slot.reads.map((value) => ({ ...node, value: node.value.replaceAll(slot.written, value) }));
  });
}

const utility = (name: string, nodes: Node[]): AtRule => atRule("utility", name, nodes);

/** `themeCss` is the whole default theme. Only the curves Tailwind lacks are taken from it. */
export function tailwindMotionCss(themeCss: string): string {
  const theme = new Theme();
  theme.set("--spacing", "0.25rem");
  const utilities = createUtilities(theme);
  const fixed = [...utilities.additions].filter((name) => utilities.hasStatic(name));
  const missing = [...utilities.additions].filter((name) => utilities.hasFunctional(name) && !SLOTS[name] && !NAMED.includes(name));
  if (missing.length) throw new Error(`Say how Tailwind should read ${missing.join(", ")}`);
  const curves = themeCss.match(/^\s*--ease-(?:in-out-\w+|out-\w+|drawer): .+;$/gm) ?? [];
  return [
    "/* Whirlwind's motion classes for Tailwind CSS v4. Import it after tailwindcss. */",
    `@theme default {\n${curves.map((curve) => `  ${curve.trim()}`).join("\n")}\n}`,
    print(propertyRules(REGISTERED, utilities)).trim(),
    ...[...theme.keyframes.values()],
    print([...fixed, ...NAMED].map((name) => utility(name, rulesFor(name, utilities)))).trim(),
    print(Object.entries(SLOTS).map(([root, slot]) => utility(`${root}-*`, open(rulesFor(`${root}-${STAND_IN}`, utilities), slot)))).trim(),
    "",
  ].join("\n\n");
}
