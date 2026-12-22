import { springEasing } from "../../../packages/core/src/motion/spring";

export const CURVE = { width: 320, height: 180, base: 164, target: 72 };

/** The engine's own linear() curve as an SVG path, so the drawing can't differ from the CSS. */
export function curvePath(bounce: number): string {
  const points = springEasing(bounce).slice("linear(".length, -1).split(",").map(Number);
  const y = (value: number) => CURVE.base - value * (CURVE.base - CURVE.target);
  return points
    .map((value, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * CURVE.width).toFixed(1)} ${y(value).toFixed(1)}`)
    .join("");
}
