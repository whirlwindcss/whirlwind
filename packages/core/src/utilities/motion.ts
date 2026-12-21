import { decl } from "../css";
import type { Kit } from "./kit";

const COLOURS =
  "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to";

/** Transitions and animation utilities. */
export function motion(kit: Kit): void {
  transitions(kit);
  timing(kit);
  const { u, one, resolve } = kit;
  u.functional("animate", (c) => {
    const value = resolve(c, { themeKeys: ["--animate"], named: { none: "none" } });
    return value === null ? null : one("animation", value);
  });
}

/**
 * `transition-*` picks the properties to animate. Every form but `none`
 * also sets the timing function and duration, deferring to `ease-*` and
 * `duration-*` through `--tw-ease` and `--tw-duration`.
 */
function transitions(kit: Kit): void {
  const { u, theme, staticUtility, resolve } = kit;
  const ease = `var(--tw-ease, ${theme.resolve(null, ["--default-transition-timing-function"]) ?? "ease"})`;
  const duration = `var(--tw-duration, ${theme.resolve(null, ["--default-transition-duration"]) ?? "0s"})`;
  const withTiming = (properties: string) => [
    decl("transition-property", properties),
    decl("transition-timing-function", ease),
    decl("transition-duration", duration),
  ];
  const named: Record<string, string> = {
    all: "all",
    colors: COLOURS,
    opacity: "opacity",
    shadow: "box-shadow",
    transform: "transform, translate, scale, rotate",
  };
  u.static("transition", () =>
    withTiming(
      `${COLOURS}, opacity, box-shadow, transform, translate, scale, rotate, filter, -webkit-backdrop-filter, backdrop-filter, display, content-visibility, overlay, pointer-events`,
    ),
  );
  for (const [name, properties] of Object.entries(named)) u.static(`transition-${name}`, () => withTiming(properties));
  staticUtility("transition-none", [["transition-property", "none"]]);
  staticUtility("transition-discrete", [["transition-behavior", "allow-discrete"]]);
  staticUtility("transition-normal", [["transition-behavior", "normal"]]);
  u.functional("transition", (c) => {
    const value = resolve(c, { themeKeys: ["--transition-property"] });
    return value === null ? null : withTiming(value);
  });
}

/**
 * `duration-*`, `delay-*` and `ease-*`. Duration and easing are kept in
 * `--tw-duration` / `--tw-ease` too, so `transition-*` picks them up; the
 * `-initial` forms only reset those variables.
 */
function timing(kit: Kit): void {
  const { u, isInteger, one, staticUtility, resolve } = kit;
  u.property("--tw-duration");
  u.property("--tw-ease");
  staticUtility("duration-initial", [["--tw-duration", "initial"]]);
  u.functional("duration", (c) => {
    const value = resolve(c, { themeKeys: ["--transition-duration"], bare: (v) => (isInteger(v) ? `${v}ms` : null) });
    return value === null ? null : [decl("--tw-duration", value), decl("transition-duration", value)];
  });
  u.functional("delay", (c) => {
    const value = resolve(c, { themeKeys: ["--transition-delay"], bare: (v) => (isInteger(v) ? `${v}ms` : null) });
    return value === null ? null : one("transition-delay", value);
  });
  staticUtility("ease-initial", [["--tw-ease", "initial"]]);
  u.functional("ease", (c) => {
    const value = resolve(c, { themeKeys: ["--ease"], named: { linear: "linear" } });
    return value === null ? null : [decl("--tw-ease", value), decl("transition-timing-function", value)];
  });
}
