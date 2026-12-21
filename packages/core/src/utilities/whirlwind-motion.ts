import type { Value } from "../candidate";
import { atRule, decl, type Node, rule } from "../css";
import { parseBounce, parseDuration, SPRINGS, type Spring, springEasing } from "../motion/spring";
import type { Kit } from "./kit";

/**
 * Whirlwind's own motion utilities, beyond Tailwind. The rules they follow:
 * entrances ease out and stay under 300 ms; things scale from 0.95, never
 * from 0; only opacity, transforms and blur move; reduced motion turns all
 * of it off.
 */

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const REDUCED = "(prefers-reduced-motion: reduce)";
const SAFE = "(prefers-reduced-motion: no-preference)";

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
 * The closed states CSS can see. An element removed from the page by a
 * framework has no closed state, so its exit needs the optional JS package.
 */
const CLOSED = '&:is([popover]:not(:popover-open), dialog:not([open]), [hidden], [data-state="closed"])';

/**
 * Every Whirlwind motion class transitions the same properties, so combining
 * `enter-fade press lift` never drops one class's transition for another's.
 */
const MOVING = "opacity, translate, scale, filter, display, overlay";

const transition = (duration: string): Node[] => [
  decl("transition-property", MOVING),
  decl("transition-behavior", "allow-discrete"),
  decl("transition-duration", `var(--tw-duration, ${duration})`),
  decl("transition-timing-function", `var(--tw-ease, ${EASE_OUT})`),
];
const enterTransition = () => transition("var(--ww-enter-duration, 200ms)");

export function whirlwindMotion(kit: Kit): void {
  const { u } = kit;

  for (const [name, from] of Object.entries(ENTRANCES)) {
    u.static(`enter-${name}`, () => [
      ...enterTransition(),
      atRule("media", SAFE, [
        atRule(
          "starting-style",
          "",
          from.map(([p, v]) => decl(p, v)),
        ),
      ]),
    ]);
  }
  for (const name of ["enter", "exit"]) {
    u.functional(`${name}-distance`, (c) => {
      const value = kit.resolve(c, { themeKeys: ["--spacing"], spacing: true });
      return value === null ? null : [decl(`--ww-${name}-distance`, value)];
    });
  }

  // Exits: the closed state's values, reached with the exit's own, shorter transition.
  for (const [name, to] of Object.entries(EXITS)) {
    u.static(`exit-${name}`, () => [
      rule(CLOSED, [
        ...transition("var(--ww-exit-duration, 150ms)"),
        atRule(
          "media",
          SAFE,
          to.map(([p, v]) => decl(p, v)),
        ),
      ]),
    ]);
  }

  // Lift: a small rise on hover, only where hover is real (fine pointers).
  u.static("lift", () => [
    ...transition("200ms"),
    atRule("media", "(hover: hover) and (pointer: fine)", [rule("&:hover", [decl("translate", "0 var(--ww-lift-distance, -2px)")])]),
    atRule("media", REDUCED, [decl("transition-duration", "0s")]),
  ]);

  // Press: a small, quick give under the finger. Hover-capable fine pointers
  // only for the hover lift; the press itself works everywhere.
  u.static("press", () => [
    ...transition("160ms"),
    rule("&:active", [decl("scale", "var(--ww-press-scale, 0.97)")]),
    atRule("media", REDUCED, [decl("transition-duration", "0s")]),
  ]);

  // Stagger: children enter one after another. sibling-index() where the
  // browser has it, nth-child steps for the first ten otherwise.
  u.functional("stagger", (c) => {
    const step = kit.resolve(c, { bare: (v) => (kit.isInteger(v) ? `${v}ms` : null) });
    if (step === null) return null;
    const children: Node[] = [];
    for (let i = 2; i <= 10; i++) children.push(rule(`& > :nth-child(${i})`, [decl("transition-delay", `calc(${step} * ${i - 1})`)]));
    return [
      ...children,
      atRule("supports", "(transition-delay: calc(sibling-index() * 1ms))", [
        rule("& > *", [decl("transition-delay", `calc(${step} * (sibling-index() - 1))`)]),
      ]),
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
