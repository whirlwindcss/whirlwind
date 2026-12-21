/**
 * Springs as CSS easing. A damped spring's shape depends only on its damping
 * ratio, so each preset is sampled once into a `linear()` curve and the
 * duration stays a separate, ordinary value.
 */

export type Spring = { damping: number; duration: number };

/** Presets kept within the house rules: UI motion under 300 ms, overshoot at most ~10%. */
export const SPRINGS: Record<string, Spring> = {
  DEFAULT: { damping: 1, duration: 300 },
  snappy: { damping: 0.85, duration: 220 },
  gentle: { damping: 1, duration: 400 },
  bouncy: { damping: 0.6, duration: 350 },
};

/** Position of a unit spring released from 0 towards 1, at time t (natural frequency 1). */
function position(damping: number, t: number): number {
  if (damping >= 1) return 1 - Math.exp(-t) * (1 + t);
  const damped = Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * t) * (Math.cos(damped * t) + (damping / damped) * Math.sin(damped * t));
}

/** Time for the spring to stay within 0.1% of rest. */
function settleTime(damping: number): number {
  let settled = 0;
  for (let t = 0; t < 60; t += 0.01) if (Math.abs(1 - position(damping, t)) > 0.001) settled = t;
  return settled;
}

const round = (value: number) => Number(value.toFixed(4)).toString();

/** `linear(0, 0.0123, …, 1)`: the spring sampled at even steps. */
export function springEasing(damping: number, samples = 40): string {
  const end = settleTime(damping);
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) points.push(round(i === samples ? 1 : position(damping, (end * i) / samples)));
  return `linear(${points.join(", ")})`;
}
