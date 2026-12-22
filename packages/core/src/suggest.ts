import { segment } from "./candidate";

/** Edit distance with transpositions, stopping early once it passes `limit`. */
export function distance(a: string, b: string, limit = 3): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

/** A short name two letters off is a different word, not a typo. */
const allowed = (name: string) => (name.length <= 3 ? 1 : 2);

/**
 * The closest real class to a misspelt one: `sclae-105` → `scale-105`.
 * Candidates keep the variants and value and swap only the utility name;
 * `works` confirms a candidate compiles before it is offered.
 */
export function suggest(raw: string, names: { statics: string[]; roots: string[] }, works: (raw: string) => boolean): string | null {
  const parts = segment(raw, ":");
  const base = parts.pop() ?? "";
  const prefix = parts.length ? `${parts.join(":")}:` : "";
  const options: Array<[number, string]> = [];
  for (const name of names.statics) {
    const d = distance(base, name, 2);
    if (d <= allowed(name)) options.push([d, name]);
  }
  for (let index = base.indexOf("-"); index > 0; index = base.indexOf("-", index + 1)) {
    const root = base.slice(0, index);
    const rest = base.slice(index);
    for (const known of names.roots) {
      const d = distance(root, known, 2);
      if (d > 0 && d <= allowed(known)) options.push([d, known + rest]);
    }
  }
  options.sort((a, z) => a[0] - z[0] || a[1].localeCompare(z[1]));
  for (const [, option] of options) if (works(prefix + option)) return prefix + option;
  return null;
}
