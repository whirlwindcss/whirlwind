/**
 * Springs as CSS easing. A spring is described by two numbers people can
 * reason about: bounce (0 settles with no overshoot, higher overshoots more)
 * and duration (how long until it is at rest). Its shape depends only on
 * bounce, so it is sampled once into a `linear()` curve at build time and the
 * duration stays an ordinary transition-duration.
 */

export type Spring = { bounce: number; duration: number };

/** Presets kept within the house rules: UI motion at or under 300 ms, overshoot at most ~5%. */
export const SPRINGS: Record<string, Spring> = {
  DEFAULT: { bounce: 0, duration: 250 },
  snappy: { bounce: 0.15, duration: 180 },
  soft: { bounce: 0, duration: 300 },
  bouncy: { bounce: 0.3, duration: 300 },
};

/** Bounce past this point oscillates for longer than any UI transition should last. */
export const MAX_BOUNCE = 0.9;

/** Position of a unit spring released from 0 towards 1 at time t (natural frequency 1). */
function position(damping: number, t: number): number {
  if (damping >= 1) return 1 - Math.exp(-t) * (1 + t);
  const damped = Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * t) * (Math.cos(damped * t) + (damping / damped) * Math.sin(damped * t));
}

/** Time for the spring to stay within 0.1% of rest. */
function settleTime(damping: number): number {
  let settled = 0;
  for (let t = 0; t < 120; t += 0.01) if (Math.abs(1 - position(damping, t)) > 0.001) settled = t;
  return settled;
}

const round = (value: number) => Number(value.toFixed(4)).toString();

/** `linear(0, 0.0123, …, 1)`: the spring sampled at even steps. More bounce needs more samples. */
export function springEasing(bounce: number, samples = bounce > 0.3 ? 64 : 40): string {
  const damping = 1 - Math.min(Math.max(bounce, 0), MAX_BOUNCE);
  const end = settleTime(damping);
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) points.push(round(i === samples ? 1 : position(damping, (end * i) / samples)));
  return `linear(${points.join(", ")})`;
}

/** `350ms`, `0.35s` or a bare `350` (ms) as milliseconds. Null when it is none of those. */
export function parseDuration(text: string): number | null {
  const match = /^(\d*\.?\d+)(ms|s)?$/.exec(text.trim());
  if (!match) return null;
  const value = Number(match[1]);
  return match[2] === "s" ? value * 1000 : value;
}

/** A bounce between 0 and MAX_BOUNCE, or null. */
export function parseBounce(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d*\.?\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value <= MAX_BOUNCE ? value : null;
}
