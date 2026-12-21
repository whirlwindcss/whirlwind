import { decl } from "../css";
import type { Kit } from "./kit";
import type { Functional, Output } from "./registry";

const NUMBER = String.raw`[+-]?\d*\.?\d+(?:[eE][+-]?\d+)?`;
/** Three numbers: an axis for `rotate-[1_2_3_45deg]`-style values. */
const VECTOR = new RegExp(`^${NUMBER} +${NUMBER} +${NUMBER}$`);

/** The `transform` chain the rotate-x/y/z and skew utilities compose into. */
const TRANSFORM_VALUE = ["rotate-x", "rotate-y", "rotate-z", "skew-x", "skew-y"].map((name) => `var(--tw-${name}, )`).join(" ");

/** Transforms utilities: translate, scale, rotate, skew, transform, perspective, origin, zoom. */
export function transforms(kit: Kit): void {
  translate(kit);
  scale(kit);
  rotate(kit);
  transformChain(kit);
  perspectiveAndOrigin(kit);
  transformStatics(kit);
}

/**
 * `translate-*` on both axes, one axis, or z. x/y accept fractions and
 * `full`; z is spacing-only. `translate-3d` switches to the three-value form.
 */
function translate(kit: Kit): void {
  const { u, staticUtility, resolve } = kit;
  for (const axis of ["x", "y", "z"]) u.property(`--tw-translate-${axis}`, "*", "0");
  const flat = "var(--tw-translate-x) var(--tw-translate-y)";
  const deep = `${flat} var(--tw-translate-z)`;
  const value = (c: Functional, fractions: boolean) => {
    if (c.value?.kind === "named" && !c.modifier) {
      if (c.value.value === "px") return c.negative ? "-1px" : "1px";
      if (fractions && c.value.value === "full") return c.negative ? "-100%" : "100%";
    }
    return resolve(c, { themeKeys: ["--translate", "--spacing"], spacing: true, fractions, negative: true });
  };
  staticUtility("translate-none", [["translate", "none"]]);
  u.functional("translate", (c) => {
    const v = value(c, true);
    return v === null ? null : [decl("--tw-translate-x", v), decl("--tw-translate-y", v), decl("translate", flat)];
  });
  for (const axis of ["x", "y"] as const) {
    u.functional(`translate-${axis}`, (c) => {
      const v = value(c, true);
      return v === null ? null : [decl(`--tw-translate-${axis}`, v), decl("translate", flat)];
    });
  }
  u.functional("translate-z", (c) => {
    const v = value(c, false);
    return v === null ? null : [decl("--tw-translate-z", v), decl("translate", deep)];
  });
  staticUtility("translate-3d", [["translate", deep]]);
}

/** `scale-*` (percent by bare integer), per axis, and `scale-3d`. */
function scale(kit: Kit): void {
  const { u, isInteger, one, staticUtility, negate, resolve } = kit;
  for (const axis of ["x", "y", "z"]) u.property(`--tw-scale-${axis}`, "*", "1");
  const flat = "var(--tw-scale-x) var(--tw-scale-y)";
  const value = (c: Functional) => resolve(c, { themeKeys: ["--scale"], negative: true, bare: (v) => (isInteger(v) ? `${v}%` : null) });
  staticUtility("scale-none", [["scale", "none"]]);
  u.functional("scale", (c) => {
    if (c.value?.kind === "arbitrary" && !c.modifier) return one("scale", negate(c.value.value, c.negative));
    const v = value(c);
    if (v === null) return null;
    return [decl("--tw-scale-x", v), decl("--tw-scale-y", v), decl("--tw-scale-z", v), decl("scale", flat)];
  });
  for (const axis of ["x", "y", "z"] as const) {
    u.functional(`scale-${axis}`, (c) => {
      const v = value(c);
      return v === null ? null : [decl(`--tw-scale-${axis}`, v), decl("scale", axis === "z" ? `${flat} var(--tw-scale-z)` : flat)];
    });
  }
  staticUtility("scale-3d", [["scale", `${flat} var(--tw-scale-z)`]]);
}

/** `rotate-*` sets `rotate`; an arbitrary three-number vector rotates about that axis. */
function rotate(kit: Kit): void {
  const { u, isInteger, one, staticUtility, negate, resolve } = kit;
  staticUtility("rotate-none", [["rotate", "none"]]);
  u.functional("rotate", (c) => {
    if (c.value?.kind === "arbitrary" && !c.modifier) {
      const isVector = c.value.dataType === "vector" || (!c.value.dataType && VECTOR.test(c.value.value));
      return one("rotate", isVector ? `${c.value.value} var(--tw-rotate)` : negate(c.value.value, c.negative));
    }
    const value = resolve(c, { themeKeys: ["--rotate"], negative: true, bare: (v) => (isInteger(v) ? `${v}deg` : null) });
    return value === null ? null : one("rotate", value);
  });
}

/**
 * The composed `transform`: rotate-x/y/z and skew/skew-x/skew-y each set one
 * variable of the chain; `transform` re-applies it, `transform-gpu` adds
 * `translateZ(0)`, and `transform-[...]` replaces it.
 */
function transformChain(kit: Kit): void {
  const { u, isInteger, one, staticUtility, resolve } = kit;
  for (const name of ["rotate-x", "rotate-y", "rotate-z", "skew-x", "skew-y"]) u.property(`--tw-${name}`);
  const degrees = (c: Functional, themeKeys: string[]) =>
    resolve(c, { themeKeys, negative: true, bare: (v) => (isInteger(v) ? `${v}deg` : null) });
  const chain = (vars: Array<[string, string]>): Output => [...vars.map(([name, v]) => decl(name, v)), decl("transform", TRANSFORM_VALUE)];

  for (const axis of ["x", "y", "z"]) {
    u.functional(`rotate-${axis}`, (c) => {
      const v = degrees(c, ["--rotate"]);
      return v === null ? null : chain([[`--tw-rotate-${axis}`, `rotate${axis.toUpperCase()}(${v})`]]);
    });
  }
  u.functional("skew", (c) => {
    const v = degrees(c, ["--skew"]);
    return v === null
      ? null
      : chain([
          ["--tw-skew-x", `skewX(${v})`],
          ["--tw-skew-y", `skewY(${v})`],
        ]);
  });
  for (const axis of ["x", "y"]) {
    u.functional(`skew-${axis}`, (c) => {
      const v = degrees(c, ["--skew"]);
      return v === null ? null : chain([[`--tw-skew-${axis}`, `skew${axis.toUpperCase()}(${v})`]]);
    });
  }
  u.static("transform", () => one("transform", TRANSFORM_VALUE));
  u.functional("transform", (c) => (c.value?.kind === "arbitrary" && !c.modifier && !c.negative ? one("transform", c.value.value) : null));
  staticUtility("transform-cpu", [["transform", TRANSFORM_VALUE]]);
  staticUtility("transform-gpu", [["transform", `translateZ(0) ${TRANSFORM_VALUE}`]]);
  staticUtility("transform-none", [["transform", "none"]]);
}

const POSITIONS: Record<string, string> = {
  center: "center",
  top: "top",
  "top-right": "100% 0",
  right: "100%",
  "bottom-right": "100% 100%",
  bottom: "bottom",
  "bottom-left": "0 100%",
  left: "0",
  "top-left": "0 0",
};

/** `origin-*`, `perspective-*` and `perspective-origin-*`: keywords, theme values or arbitrary. */
function perspectiveAndOrigin(kit: Kit): void {
  const { u, one, resolve } = kit;
  const families: Array<[string, string, string[], Record<string, string>]> = [
    ["origin", "transform-origin", ["--transform-origin"], POSITIONS],
    ["perspective-origin", "perspective-origin", ["--perspective-origin"], POSITIONS],
    ["perspective", "perspective", ["--perspective"], { none: "none" }],
  ];
  for (const [root, property, themeKeys, named] of families) {
    u.functional(root, (c) => {
      const value = resolve(c, { themeKeys, named });
      return value === null ? null : one(property, value);
    });
  }
}

/** Zoom, transform-style, transform-box and backface visibility. */
function transformStatics(kit: Kit): void {
  const { u, isInteger, one, staticUtility, resolve } = kit;
  u.functional("zoom", (c) => {
    const value = resolve(c, { bare: (v) => (isInteger(v) ? `${v}%` : null) });
    return value === null ? null : one("zoom", value);
  });
  staticUtility("transform-flat", [["transform-style", "flat"]]);
  staticUtility("transform-3d", [["transform-style", "preserve-3d"]]);
  for (const box of ["content", "border", "fill", "stroke", "view"]) staticUtility(`transform-${box}`, [["transform-box", `${box}-box`]]);
  staticUtility("backface-visible", [["backface-visibility", "visible"]]);
  staticUtility("backface-hidden", [["backface-visibility", "hidden"]]);
}
