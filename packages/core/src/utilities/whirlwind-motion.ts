import { atRule, decl, type Node, rule } from "../css";
import { SPRINGS, springEasing } from "../motion/spring";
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

/** One transition for every entrance, so combined presets never fight over it. */
const enterTransition = (): Node[] => [
  decl("transition-property", "opacity, translate, scale, filter, display, overlay"),
  decl("transition-behavior", "allow-discrete"),
  decl("transition-duration", "var(--tw-duration, var(--ww-enter-duration, 200ms))"),
  decl("transition-timing-function", `var(--tw-ease, ${EASE_OUT})`),
];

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
  u.functional("enter-distance", (c) => {
    const value = kit.resolve(c, { themeKeys: ["--spacing"], spacing: true });
    return value === null ? null : [decl("--ww-enter-distance", value)];
  });

  // Press: a small, quick give under the finger. Hover-capable fine pointers
  // only for the hover lift; the press itself works everywhere.
  u.static("press", () => [
    decl("transition-property", "scale"),
    decl("transition-duration", "var(--tw-duration, 160ms)"),
    decl("transition-timing-function", `var(--tw-ease, ${EASE_OUT})`),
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
  for (const [name, spring] of Object.entries(SPRINGS)) {
    const easing = springEasing(spring.damping);
    const duration = `${spring.duration}ms`;
    u.static(name === "DEFAULT" ? "spring" : `spring-${name}`, () => [
      decl("--tw-ease", easing),
      decl("transition-timing-function", easing),
      decl("--tw-duration", duration),
      decl("transition-duration", duration),
    ]);
  }
}
