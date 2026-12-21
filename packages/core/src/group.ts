import { segment } from "./candidate";

/**
 * Variant grouping: `hover:(text-white,scale-105)` is one class that means
 * `hover:text-white hover:scale-105`. Members split on commas outside
 * brackets, groups nest, and a trailing `!` makes every member important.
 *
 * Returns null when `raw` is not a group, the expanded members when it is,
 * and an empty list when it is a malformed group.
 */
export function expandGroup(raw: string): string[] | null {
  let body = raw;
  let important = "";
  if (body.endsWith(")!")) {
    important = "!";
    body = body.slice(0, -1);
  }
  const parts = segment(body, ":");
  const last = parts.pop() ?? "";
  if (!last.startsWith("(")) return null;
  if (!last.endsWith(")") || parts.length === 0 || parts.some((part) => part === "")) return [];

  const prefix = `${parts.join(":")}:`;
  const members = segment(last.slice(1, -1), ",");
  if (members.some((member) => member === "")) return [];

  const out: string[] = [];
  for (const member of members) {
    const full = `${prefix}${member}${important}`;
    const nested = expandGroup(full);
    if (nested === null) out.push(full);
    else if (nested.length === 0) return [];
    else out.push(...nested);
  }
  return out;
}
