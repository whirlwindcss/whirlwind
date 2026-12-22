import type { Value } from "../candidate";
import { atRule, decl, type Node, rule } from "../css";
import { parseBounce, parseDuration, SPRINGS, type Spring, springEasing } from "../motion/spring";
import type { Kit } from "./kit";
import { whirlwindFold } from "./whirlwind-fold";
import { whirlwindIcons } from "./whirlwind-icons";
import { whirlwindScroll } from "./whirlwind-scroll";

/**
 * Whirlwind's own motion utilities, beyond Tailwind. The rules they follow:
 * entrances ease out and stay under 200 ms, exits are quicker still; things scale from 0.95, never
 * from 0; only opacity, transforms and blur move; reduced motion keeps the
 * fades and drops everything that moves, scales or blurs.
 */

export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const REDUCED = "(prefers-reduced-motion: reduce)";
export const SAFE = "(prefers-reduced-motion: no-preference)";

/** What each entrance starts from. Combine them: `enter-fade enter-rise`. */
const ENTRANCES: Record<string, Array<[string, string]>> = {
  fade: [["opacity", "0"]],
  rise: [["translate", "0 var(--ww-enter-distance, 0.5rem)"]],
  fall: [["translate", "0 calc(var(--ww-enter-distance, 0.5rem) * -1)"]],
  "from-left": [["translate", "calc(var(--ww-enter-distance, 0.5rem) * -1) 0"]],
  "from-right": [["translate", "var(--ww-enter-distance, 0.5rem) 0"]],
  scale: [["scale", "0.95"]],
  blur: [["filter", "blur(4px)"]],
};

/** What each exit ends on. Exits are faster than entrances and leave the way they came. */
const EXITS: Record<string, Array<[string, string]>> = {
  fade: [["opacity", "0"]],
  rise: [["translate", "0 calc(var(--ww-exit-distance, 0.5rem) * -1)"]],
  fall: [["translate", "0 var(--ww-exit-distance, 0.5rem)"]],
  "to-left": [["translate", "calc(var(--ww-exit-distance, 0.5rem) * -1) 0"]],
  "to-right": [["translate", "var(--ww-exit-distance, 0.5rem) 0"]],
  scale: [["scale", "0.95"]],
  blur: [["filter", "blur(4px)"]],
};

/**
 * The closed states CSS can see: the browser's own, then how Radix, Base UI and
 * Headless UI mark an element they are about to remove.
 */
const CLOSED_STATES = [
  "[popover]:not(:popover-open)",
  "dialog:not([open])",
  "[hidden]",
  '[data-state="closed"]',
  "[data-ending-style]",
  // Headless UI sets data-closed on the first frame of an entrance too.
  "[data-closed]:not([data-enter])",
].join(", ");
export const CLOSED = `&:is(${CLOSED_STATES})`;

/**
 * Radix keeps a closing element on the page only while an animation runs, and
 * takes no notice of transitions. This one changes nothing you can see and
 * lasts as long as the exit. It is not empty because minifiers drop empty keyframes.
 */
const EXIT_KEYFRAMES = "@keyframes ww-exit {\n  to {\n    --ww-exit: 1;\n  }\n}";
const EXIT_DURATION = "var(--ww-exit-duration, 120ms)";
export const holdOnPage = (duration: string): Node =>
  rule('&[data-state="closed"]', [decl("animation", `ww-exit var(--tw-duration, ${duration})`)]);

/** The most lines `cycle` can take turns with. Each count needs its own keyframes. */
const CYCLE_MAX = 6;
/** How much of its turn a line spends arriving. The one before it leaves at the same time. */
const CYCLE_FADE = 0.08;
const cycleName = (count: number) => `ww-cycle-${count}`;

/** One line's turn out of `count`: it arrives from below, stays, and leaves upward as the next arrives. */
function cycleKeyframes(count: number): string {
  const at = (turns: number) => `${Number(((turns / count) * 100).toFixed(3))}%`;
  const away = (direction: string) =>
    `opacity: 0;\n    translate: 0 calc(var(--ww-cycle-distance, 0px) * ${direction});\n    filter: blur(var(--ww-cycle-blur, 0px));`;
  const shown = "opacity: 1;\n    translate: 0 0;\n    filter: blur(0px);";
  return `@keyframes ${cycleName(count)} {\n  0% {\n    ${away("1")}\n  }\n  ${at(CYCLE_FADE)}, ${at(1)} {\n    ${shown}\n  }\n  ${at(1 + CYCLE_FADE)}, 100% {\n    ${away("-1")}\n  }\n}`;
}

/** Whatever marks a button as on, so a morph follows the attribute screen readers already need. */
const ON_STATES = [
  ...["expanded", "pressed", "checked"].map((name) => `[aria-${name}="true"]`),
  ...["open", "checked", "on"].map((state) => `[data-state="${state}"]`),
  "details[open] > summary",
].join(", ");

/**
 * Sets --ww-morph from the button's state. No specificity, so morph-on and
 * morph-off always win. Starting at 0 keeps an outer morph out of this one.
 */
export const followsButton = (): Node[] => [
  rule(":where(&)", [decl("--ww-morph", "0")]),
  rule(`:where(&):where(${ON_STATES})`, [decl("--ww-morph", "1")]),
  rule(`:where(${ON_STATES}) > :where(&)`, [decl("--ww-morph", "1")]),
];

/**
 * Every Whirlwind motion class transitions the same properties, so combining
 * `enter-fade press` never drops one class's transition for another's.
 */
const MOVING = "opacity, translate, scale, filter, display, overlay";

/**
 * A pressed element, unless it draws something with its own ::after or would clip
 * this one. It counts for nothing in :where(), so any other ::after rule wins.
 */
const PRESSED = ':where(&:active:not(summary, .truncate, [class*="after:"], [class*="morph-"], [class*="overflow-"]))';

const transition = (duration: string): Node[] => [
  decl("transition-property", MOVING),
  decl("transition-behavior", "allow-discrete"),
  decl("transition-duration", `var(--tw-duration, ${duration})`),
  decl("transition-timing-function", `var(--tw-ease, ${EASE_OUT})`),
];
/** Fades are safe for everyone. Anything else waits for people who have not asked for less motion. */
const unlessReduced = (name: string, nodes: Node[]): Node[] => (name === "fade" ? nodes : [atRule("media", SAFE, nodes)]);
const enterTransition = () => transition("var(--ww-enter-duration, 180ms)");

export function whirlwindMotion(kit: Kit): void {
  const { u } = kit;
  kit.theme.keyframes.set("ww-exit", EXIT_KEYFRAMES);
  for (let count = 2; count <= CYCLE_MAX; count++) kit.theme.keyframes.set(cycleName(count), cycleKeyframes(count));

  for (const [name, from] of Object.entries(ENTRANCES)) {
    const start = from.map(([p, v]) => decl(p, v));
    u.static(`enter-${name}`, () => [
      ...enterTransition(),
      // Headless UI opens with transitions off, which uses up @starting-style, then lets go of data-closed.
      ...unlessReduced(name, [atRule("starting-style", "", start), rule("&[data-closed][data-enter]", start)]),
    ]);
  }
  for (const name of ["enter", "exit"]) {
    u.functional(`${name}-distance`, (c) => {
      // `full` is the element's own size, so a toast of any height starts just out of view.
      const full = c.value?.kind === "named" && c.value.value === "full";
      const value = full ? "100%" : kit.resolve(c, { themeKeys: ["--spacing"], spacing: true });
      return value === null ? null : [decl(`--ww-${name}-distance`, value)];
    });
  }

  // Exits: the closed state's values, reached with the exit's own, shorter transition.
  for (const [name, to] of Object.entries(EXITS)) {
    u.static(`exit-${name}`, () => [
      rule(CLOSED, [
        ...transition(EXIT_DURATION),
        ...unlessReduced(
          name,
          to.map(([p, v]) => decl(p, v)),
        ),
      ]),
      ...unlessReduced(name, [holdOnPage(EXIT_DURATION)]),
    ]);
  }

  // Press: a small, quick give under the finger. It keeps its own layer, because
  // moving to one and back redraws the text up to a pixel away. Not on a phone,
  // which is too sharp for that to show and pays for every layer.
  u.static("press", () => [
    ...transition("120ms"),
    atRule("media", SAFE, [
      atRule("media", "(pointer: fine)", [decl("will-change", "scale")]),
      rule("&:active", [decl("scale", "var(--ww-press-scale, 0.97)")]),
      // The pointer's target stays full size. Otherwise a press on the edge ends up outside, and never clicks.
      rule(`${PRESSED}::after`, [
        decl("content", '""'),
        decl("position", "absolute"),
        decl("inset", "0"),
        decl("z-index", "-1"),
        decl("border-radius", "inherit"),
        decl("transform-origin", "inherit"),
        decl("transition", "inherit"),
        decl("scale", "calc(1 / var(--ww-press-scale, 0.97))"),
        atRule("starting-style", "", [decl("scale", "1")]),
      ]),
    ]),
  ]);

  // Morph: two icons in one spot. --ww-morph runs from 0, the first icon, to 1, the second.
  u.static("morph", () => [
    decl("display", "inline-grid"),
    decl("place-items", "center"),
    rule("& > *", [
      decl("grid-area", "1 / 1"),
      decl("transition-property", "opacity, scale, filter"),
      decl("transition-duration", "var(--ww-morph-duration, 150ms)"),
      decl("transition-timing-function", EASE_OUT),
    ]),
    rule("& > :first-child", [decl("opacity", "calc(1 - var(--ww-morph, 0))")]),
    rule("& > :nth-child(2)", [decl("opacity", "var(--ww-morph, 0)")]),
    ...followsButton(),
    atRule("media", SAFE, [
      rule("& > :first-child", [
        decl("scale", "calc(1 - var(--ww-morph, 0) * 0.5)"),
        decl("filter", "blur(calc(var(--ww-morph, 0) * 4px))"),
      ]),
      rule("& > :nth-child(2)", [
        decl("scale", "calc(0.5 + var(--ww-morph, 0) * 0.5)"),
        decl("filter", "blur(calc((1 - var(--ww-morph, 0)) * 4px))"),
      ]),
    ]),
  ]);
  whirlwindIcons(kit);
  whirlwindFold(kit);
  whirlwindScroll(kit);
  u.static("morph-on", () => [decl("--ww-morph", "1")]);
  u.static("morph-off", () => [decl("--ww-morph", "0")]);

  // Stagger: children enter one after another. sibling-index() where the
  // browser has it, nth-child steps for the first ten otherwise. The last rule
  // drops the delay once a child is being used or closed, so only entrances wait.
  u.functional("stagger", (c) => {
    const step = kit.resolve(c, { bare: (v) => (kit.isInteger(v) ? `${v}ms` : null) });
    if (step === null) return null;
    const children: Node[] = [];
    for (let i = 2; i <= 10; i++) children.push(rule(`& > :nth-child(${i})`, [decl("transition-delay", `calc(${step} * ${i - 1})`)]));
    return [
      atRule("media", SAFE, [
        ...children,
        atRule("supports", "(transition-delay: calc(sibling-index() * 1ms))", [
          rule("& > *", [decl("transition-delay", `calc(${step} * (sibling-index() - 1))`)]),
        ]),
        rule(`& > :is(:hover, :active, :focus-within, ${CLOSED_STATES})`, [decl("transition-delay", "0s")]),
      ]),
    ];
  });

  // Cycle: lines of text in one spot, taking turns. The number is how long each stays.
  u.functional("cycle", (c) => {
    const turn = c.value === null ? "3000ms" : kit.resolve(c, { bare: (v) => (kit.isInteger(v) ? `${v}ms` : null) });
    if (turn === null) return null;
    const counts: Node[] = [];
    for (let count = 2; count <= CYCLE_MAX; count++) {
      counts.push(
        rule(`&:has(> :nth-child(${count}):last-child) > *`, [
          // Not the shorthand, which would reset the delays and the pause below.
          decl("animation-name", cycleName(count)),
          decl("animation-duration", `calc(var(--ww-cycle-turn) * ${count})`),
        ]),
      );
    }
    // Every line starts early by one fade, so the first is already there when the page appears.
    const delays: Node[] = [];
    for (let i = 1; i <= CYCLE_MAX; i++) {
      delays.push(rule(`& > :nth-child(${i})`, [decl("animation-delay", `calc(var(--ww-cycle-turn) * ${i - 1 - CYCLE_FADE})`)]));
    }
    return [
      decl("--ww-cycle-turn", turn),
      decl("display", "grid"),
      rule("& > *", [
        decl("grid-area", "1 / 1"),
        decl("animation-timing-function", EASE_OUT),
        decl("animation-iteration-count", "infinite"),
      ]),
      rule("& > :nth-child(n + 2)", [decl("opacity", "0")]),
      ...counts,
      ...delays,
      rule("&:is(:hover, :focus-within) > *", [decl("animation-play-state", "paused")]),
      atRule("media", SAFE, [decl("--ww-cycle-distance", "0.5em"), decl("--ww-cycle-blur", "2px")]),
    ];
  });

  // Springs: easing and the duration that suits it, in one class.
  //   spring, spring-bouncy        presets (theme: --spring-<name>, --spring-<name>--duration)
  //   spring-bouncy/500            preset with its duration in ms
  //   spring-[0.3,400ms]           bounce and duration
  u.functional("spring", (c) => {
    const spring = resolveSpring(kit, c.value);
    if (!spring) return null;
    const duration = c.modifier ? parseDuration(c.modifier.value) : spring.duration;
    if (duration === null) return null;
    const easing = springEasing(spring.bounce);
    return [
      decl("--tw-ease", easing),
      decl("transition-timing-function", easing),
      decl("--tw-duration", `${duration}ms`),
      decl("transition-duration", `${duration}ms`),
      atRule("media", REDUCED, [decl("transition-duration", "0s")]),
    ];
  });
}

/** A preset from the theme (overriding the built-in one) or an arbitrary `[bounce,duration]`. */
function resolveSpring(kit: Kit, value: Value | null): Spring | null {
  if (value?.kind === "arbitrary") {
    const [bounceText, durationText] = value.value.split(",");
    const bounce = parseBounce(bounceText ?? "");
    const duration = durationText === undefined ? SPRINGS.DEFAULT.duration : parseDuration(durationText);
    return bounce === null || duration === null ? null : { bounce, duration };
  }
  const name = value === null ? "DEFAULT" : value.value;
  const key = name === "DEFAULT" ? "--spring" : `--spring-${name}`;
  const fallback = SPRINGS[name];
  const themeBounce = kit.theme.get(key);
  const themeDuration = kit.theme.get(`${key}--duration`);
  const bounce = themeBounce === undefined ? fallback?.bounce : parseBounce(themeBounce);
  const duration = themeDuration === undefined ? fallback?.duration : parseDuration(themeDuration);
  if (bounce === undefined || bounce === null || duration === undefined || duration === null) return null;
  return { bounce, duration };
}
