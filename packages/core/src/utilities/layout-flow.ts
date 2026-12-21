import { decl } from "../css";
import type { Kit } from "./kit";

/** Multi-column layout: `columns-*` and the `break-*` fragmentation controls. */
export function columnsAndBreaks(kit: Kit): void {
  const { u, isInteger, one, staticUtility, resolve } = kit;
  u.functional("columns", (c) => {
    const value = resolve(c, {
      themeKeys: ["--columns", "--container"],
      named: { auto: "auto" },
      bare: (v) => (isInteger(v) ? v : null),
    });
    return value === null ? null : one("columns", value);
  });
  for (const value of ["auto", "avoid", "all", "avoid-page", "page", "left", "right", "column"]) {
    staticUtility(`break-before-${value}`, [["break-before", value]]);
    staticUtility(`break-after-${value}`, [["break-after", value]]);
  }
  for (const value of ["auto", "avoid", "avoid-page", "avoid-column"]) staticUtility(`break-inside-${value}`, [["break-inside", value]]);
}

/**
 * CSS containment. The composable keywords (`contain-size`, `-layout`,
 * `-paint`, `-style`) each set one variable so they stack on one element.
 */
export function containment(kit: Kit): void {
  const { u, one, staticUtility } = kit;
  const parts = ["size", "layout", "paint", "style"];
  for (const part of parts) u.property(`--tw-contain-${part}`);
  const value = parts.map((part) => `var(--tw-contain-${part}, )`).join(" ");
  for (const keyword of ["none", "content", "strict"]) staticUtility(`contain-${keyword}`, [["contain", keyword]]);
  const composable: Array<[string, string, string]> = [
    ["size", "size", "size"],
    ["inline-size", "size", "inline-size"],
    ["layout", "layout", "layout"],
    ["paint", "paint", "paint"],
    ["style", "style", "style"],
  ];
  for (const [name, part, keyword] of composable) {
    staticUtility(`contain-${name}`, [
      [`--tw-contain-${part}`, keyword],
      ["contain", value],
    ]);
  }
  u.functional("contain", (c) => (c.value?.kind === "arbitrary" && !c.modifier && !c.negative ? one("contain", c.value.value) : null));
}

/**
 * `@container` marks a query container: `inline-size` by default, `normal`,
 * `size` or an arbitrary type, and a name from the modifier
 * (`@container/sidebar`).
 */
export function queryContainers(kit: Kit): void {
  kit.u.functional("@container", (c) => {
    if (c.negative) return null;
    let value: string | null = null;
    if (c.value === null) value = "inline-size";
    else if (c.value.kind === "arbitrary") value = c.value.value;
    else if (c.value.value === "normal" || c.value.value === "size") value = c.value.value;
    if (value === null) return null;
    if (c.modifier) return [decl("container-type", value), decl("container-name", c.modifier.value)];
    return [decl("container-type", value)];
  });
}

/** Tables, fragment decoration and form field sizing. (`content-*` lives in typography-extras.ts.) */
export function flowMisc(kit: Kit): void {
  const { staticUtility } = kit;
  staticUtility("table-auto", [["table-layout", "auto"]]);
  staticUtility("table-fixed", [["table-layout", "fixed"]]);
  staticUtility("caption-top", [["caption-side", "top"]]);
  staticUtility("caption-bottom", [["caption-side", "bottom"]]);
  for (const value of ["slice", "clone"]) {
    staticUtility(`box-decoration-${value}`, [
      ["-webkit-box-decoration-break", value],
      ["box-decoration-break", value],
    ]);
  }
  staticUtility("field-sizing-content", [["field-sizing", "content"]]);
  staticUtility("field-sizing-fixed", [["field-sizing", "fixed"]]);
}
