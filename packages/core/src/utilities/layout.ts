import { decl, rule } from "../css";
import type { Kit } from "./kit";
import { columnsAndBreaks, containment, flowMisc, queryContainers } from "./layout-flow";
import { container, logicalSizing, spacingValue } from "./layout-sizing";

/** A resolved `0` in any length unit (or none): `space-x-0` prints a bare `0`. */
const isZero = (value: string) => /^-?0*\.?0+(px|r?em|ch|ex|lh|v[whib]|[sld]v[whib]|vmin|vmax|cm|mm|in|pt|pc|q)?$/i.test(value);

/** Layout utilities. */
export function layout(kit: Kit): void {
  const { u, isInteger, one, staticUtility, resolve } = kit;
  container(kit);
  logicalSizing(kit);
  columnsAndBreaks(kit);
  containment(kit);
  queryContainers(kit);
  flowMisc(kit);

  staticUtility("sr-only", [
    ["position", "absolute"],
    ["width", "1px"],
    ["height", "1px"],
    ["padding", "0"],
    ["margin", "-1px"],
    ["overflow", "hidden"],
    ["clip-path", "inset(50%)"],
    ["white-space", "nowrap"],
    ["border-width", "0"],
  ]);
  staticUtility("not-sr-only", [
    ["position", "static"],
    ["width", "auto"],
    ["height", "auto"],
    ["padding", "0"],
    ["margin", "0"],
    ["overflow", "visible"],
    ["clip-path", "none"],
    ["white-space", "normal"],
  ]);
  staticUtility("pointer-events-none", [["pointer-events", "none"]]);
  staticUtility("pointer-events-auto", [["pointer-events", "auto"]]);
  staticUtility("visible", [["visibility", "visible"]]);
  staticUtility("invisible", [["visibility", "hidden"]]);
  staticUtility("collapse", [["visibility", "collapse"]]);
  for (const position of ["static", "fixed", "absolute", "relative", "sticky"]) staticUtility(position, [["position", position]]);

  const insets: Array<[string, string[]]> = [
    ["inset", ["inset"]],
    ["inset-x", ["inset-inline"]],
    ["inset-y", ["inset-block"]],
    ["start", ["inset-inline-start"]],
    ["end", ["inset-inline-end"]],
    ["inset-s", ["inset-inline-start"]],
    ["inset-e", ["inset-inline-end"]],
    ["inset-bs", ["inset-block-start"]],
    ["inset-be", ["inset-block-end"]],
    ["top", ["top"]],
    ["right", ["right"]],
    ["bottom", ["bottom"]],
    ["left", ["left"]],
  ];
  for (const [root, properties] of insets) {
    const named = { auto: "auto", full: "100%", px: "1px" };
    u.functional(root, (c) => {
      const value =
        c.value?.kind === "named" && c.value.value === "full" && c.negative
          ? "-100%"
          : c.value?.kind === "named" && c.value.value === "px" && c.negative
            ? "-1px"
            : resolve(c, { themeKeys: ["--inset", "--spacing"], spacing: true, fractions: true, negative: true, named });
      return value === null ? null : properties.map((p) => decl(p, value));
    });
  }

  for (const value of ["isolate"]) staticUtility(value, [["isolation", "isolate"]]);
  staticUtility("isolation-auto", [["isolation", "auto"]]);
  u.functional("z", (c) => {
    const value = resolve(c, { themeKeys: ["--z-index"], negative: true, named: { auto: "auto" }, bare: (v) => (isInteger(v) ? v : null) });
    return value === null ? null : one("z-index", value);
  });
  u.functional("order", (c) => {
    const value = resolve(c, {
      negative: true,
      named: { first: "-9999", last: "9999", none: "0" },
      bare: (v) => (isInteger(v) ? v : null),
    });
    return value === null ? null : one("order", value);
  });

  // Grid placement
  const span = (v: string) => `span ${v} / span ${v}`;
  u.functional("col-span", (c) => {
    const value = resolve(c, { named: { full: "1 / -1" }, bare: (v) => (isInteger(v) ? span(v) : null) });
    return value === null ? null : one("grid-column", value);
  });
  u.functional("col", (c) => {
    const value = resolve(c, { negative: true, named: { auto: "auto" }, bare: (v) => (isInteger(v) ? v : null) });
    return value === null ? null : one("grid-column", value);
  });
  u.functional("row-span", (c) => {
    const value = resolve(c, { named: { full: "1 / -1" }, bare: (v) => (isInteger(v) ? span(v) : null) });
    return value === null ? null : one("grid-row", value);
  });
  u.functional("row", (c) => {
    const value = resolve(c, { negative: true, named: { auto: "auto" }, bare: (v) => (isInteger(v) ? v : null) });
    return value === null ? null : one("grid-row", value);
  });
  for (const [root, property] of [
    ["col-start", "grid-column-start"],
    ["col-end", "grid-column-end"],
    ["row-start", "grid-row-start"],
    ["row-end", "grid-row-end"],
  ] as const) {
    u.functional(root, (c) => {
      const value = resolve(c, { negative: true, named: { auto: "auto" }, bare: (v) => (isInteger(v) ? v : null) });
      return value === null ? null : one(property, value);
    });
  }

  // Float, clear, box
  for (const side of ["start", "end", "right", "left", "none"])
    staticUtility(`float-${side}`, [["float", side === "start" ? "inline-start" : side === "end" ? "inline-end" : side]]);
  for (const side of ["start", "end", "right", "left", "both", "none"])
    staticUtility(`clear-${side}`, [["clear", side === "start" ? "inline-start" : side === "end" ? "inline-end" : side]]);

  // Margin
  const margins: Array<[string, string[]]> = [
    ["m", ["margin"]],
    ["mx", ["margin-inline"]],
    ["my", ["margin-block"]],
    ["ms", ["margin-inline-start"]],
    ["me", ["margin-inline-end"]],
    ["mbs", ["margin-block-start"]],
    ["mbe", ["margin-block-end"]],
    ["mt", ["margin-top"]],
    ["mr", ["margin-right"]],
    ["mb", ["margin-bottom"]],
    ["ml", ["margin-left"]],
  ];
  for (const [root, properties] of margins) {
    u.functional(root, (c) => {
      const value =
        c.value?.kind === "named" && c.value.value === "px"
          ? c.negative
            ? "-1px"
            : "1px"
          : resolve(c, { themeKeys: ["--margin", "--spacing"], spacing: true, negative: true, named: { auto: "auto" } });
      return value === null ? null : properties.map((p) => decl(p, value));
    });
  }

  // Box sizing, display
  staticUtility("box-border", [["box-sizing", "border-box"]]);
  staticUtility("box-content", [["box-sizing", "content-box"]]);
  for (const display of [
    "block",
    "inline-block",
    "inline",
    "flex",
    "inline-flex",
    "table",
    "inline-table",
    "table-caption",
    "table-cell",
    "table-column",
    "table-column-group",
    "table-footer-group",
    "table-header-group",
    "table-row-group",
    "table-row",
    "flow-root",
    "grid",
    "inline-grid",
    "contents",
    "list-item",
  ]) {
    staticUtility(display, [["display", display]]);
  }
  staticUtility("hidden", [["display", "none"]]);

  // Aspect ratio
  u.functional("aspect", (c) => {
    const value = resolve(c, {
      themeKeys: ["--aspect"],
      fractions: true,
      named: { auto: "auto", square: "1 / 1" },
    });
    if (value?.startsWith("calc(") && c.value?.kind === "named" && c.value.fraction) return one("aspect-ratio", c.value.fraction);
    return value === null ? null : one("aspect-ratio", value);
  });

  // Sizing
  const sizeNamed = (axis: "w" | "h" | "both") => {
    const viewport = axis === "h" ? "h" : "w";
    return {
      auto: "auto",
      full: "100%",
      px: "1px",
      min: "min-content",
      max: "max-content",
      fit: "fit-content",
      screen: `100v${viewport}`,
      svw: "100svw",
      lvw: "100lvw",
      dvw: "100dvw",
      svh: "100svh",
      lvh: "100lvh",
      dvh: "100dvh",
      lh: "1lh",
    } as Record<string, string>;
  };
  const sizing: Array<[string, string[], string[], "w" | "h" | "both"]> = [
    ["w", ["width"], ["--width", "--spacing", "--container"], "w"],
    ["min-w", ["min-width"], ["--min-width", "--spacing", "--container"], "w"],
    ["max-w", ["max-width"], ["--max-width", "--spacing", "--container"], "w"],
    ["h", ["height"], ["--height", "--spacing"], "h"],
    ["min-h", ["min-height"], ["--min-height", "--height", "--spacing"], "h"],
    ["max-h", ["max-height"], ["--max-height", "--height", "--spacing"], "h"],
    ["size", ["width", "height"], ["--size", "--spacing"], "both"],
  ];
  for (const [root, properties, themeKeys, axis] of sizing) {
    u.functional(root, (c) => {
      const named = sizeNamed(axis);
      if (root === "max-w" || root === "max-h") {
        named.none = "none";
        if (root === "max-w") named.prose = "65ch";
        delete named.auto;
      }
      if (root.startsWith("min-")) named["0"] = "0px";
      const value = resolve(c, { themeKeys, spacing: true, fractions: true, named });
      if (value === null) return null;
      const sort = root === "size" ? [decl("--tw-sort", "size")] : [];
      return [...sort, ...properties.map((p) => decl(p, value))];
    });
  }

  // Flex
  u.functional("flex", (c) => {
    if (c.value?.kind === "named" && c.value.fraction && c.modifier?.kind === "named") {
      const [a, b] = c.value.fraction.split("/");
      return isInteger(a) && isInteger(b) ? one("flex", `calc(${c.value.fraction} * 100%)`) : null;
    }
    const value = resolve(c, { named: { auto: "auto", initial: "0 auto", none: "none" }, bare: (v) => (isInteger(v) ? v : null) });
    return value === null ? null : one("flex", value);
  });
  for (const [root, property] of [
    ["shrink", "flex-shrink"],
    ["grow", "flex-grow"],
  ] as const) {
    u.static(root, () => one(property, "1"));
    u.functional(root, (c) => {
      const value = resolve(c, { bare: (v) => (isInteger(v) ? v : null) });
      return value === null ? null : one(property, value);
    });
  }
  u.functional("basis", (c) => {
    const value = spacingValue(kit, c, ["--flex-basis", "--spacing", "--container"], {
      fractions: true,
      named: { auto: "auto", full: "100%" },
    });
    return value === null ? null : one("flex-basis", value);
  });
  staticUtility("flex-row", [["flex-direction", "row"]]);
  staticUtility("flex-row-reverse", [["flex-direction", "row-reverse"]]);
  staticUtility("flex-col", [["flex-direction", "column"]]);
  staticUtility("flex-col-reverse", [["flex-direction", "column-reverse"]]);
  staticUtility("flex-wrap", [["flex-wrap", "wrap"]]);
  staticUtility("flex-nowrap", [["flex-wrap", "nowrap"]]);
  staticUtility("flex-wrap-reverse", [["flex-wrap", "wrap-reverse"]]);

  // Grid templates
  const repeat = (v: string) => `repeat(${v}, minmax(0, 1fr))`;
  for (const [root, property] of [
    ["grid-cols", "grid-template-columns"],
    ["grid-rows", "grid-template-rows"],
  ] as const) {
    u.functional(root, (c) => {
      const value = resolve(c, {
        named: { none: "none", subgrid: "subgrid" },
        bare: (v) => (isInteger(v) && v !== "0" ? repeat(v) : null),
      });
      return value === null ? null : one(property, value);
    });
  }
  for (const flow of ["row", "col", "dense", "row-dense", "col-dense"]) {
    staticUtility(`grid-flow-${flow}`, [["grid-auto-flow", flow.replace("col", "column").replace("-", " ")]]);
  }
  for (const [root, property] of [
    ["auto-cols", "grid-auto-columns"],
    ["auto-rows", "grid-auto-rows"],
  ] as const) {
    u.functional(root, (c) => {
      const value = resolve(c, { named: { auto: "auto", min: "min-content", max: "max-content", fr: "minmax(0, 1fr)" } });
      return value === null ? null : one(property, value);
    });
  }

  // Gap
  for (const [root, property] of [
    ["gap", "gap"],
    ["gap-x", "column-gap"],
    ["gap-y", "row-gap"],
  ] as const) {
    u.functional(root, (c) => {
      const value =
        c.value?.kind === "named" && c.value.value === "px" ? "1px" : resolve(c, { themeKeys: ["--gap", "--spacing"], spacing: true });
      return value === null ? null : one(property, value);
    });
  }

  // space-x / space-y: margins between children, reversible. Tailwind sorts
  // space-x with row-gap and space-y with column-gap.
  const spaceSort = { x: "row-gap", y: "column-gap" };
  for (const axis of ["x", "y"] as const) {
    u.property(`--tw-space-${axis}-reverse`, "*", "0");
    u.functional(`space-${axis}`, (c) => {
      const value =
        c.value?.kind === "named" && c.value.value === "px"
          ? c.negative
            ? "-1px"
            : "1px"
          : resolve(c, { themeKeys: ["--space", "--spacing"], spacing: true, negative: true });
      if (value === null) return null;
      const [start, end] = axis === "x" ? ["margin-inline-start", "margin-inline-end"] : ["margin-block-start", "margin-block-end"];
      const zero = isZero(value);
      return [
        rule(":where(& > :not(:last-child))", [
          decl("--tw-sort", spaceSort[axis]),
          decl(`--tw-space-${axis}-reverse`, "0"),
          decl(start, zero ? "0" : `calc(${value} * var(--tw-space-${axis}-reverse))`),
          decl(end, zero ? "0" : `calc(${value} * calc(1 - var(--tw-space-${axis}-reverse)))`),
        ]),
      ];
    });
    u.static(`space-${axis}-reverse`, () => [
      rule(":where(& > :not(:last-child))", [decl("--tw-sort", spaceSort[axis]), decl(`--tw-space-${axis}-reverse`, "1")]),
    ]);
  }

  // Alignment
  const justify: Record<string, string> = {
    normal: "normal",
    center: "center",
    start: "flex-start",
    end: "flex-end",
    "center-safe": "safe center",
    "end-safe": "safe flex-end",
    between: "space-between",
    around: "space-around",
    evenly: "space-evenly",
    baseline: "baseline",
    stretch: "stretch",
  };
  for (const [name, value] of Object.entries(justify)) staticUtility(`justify-${name}`, [["justify-content", value]]);
  for (const name of ["normal", "center", "start", "end", "stretch", "center-safe", "end-safe"]) {
    staticUtility(`justify-items-${name}`, [["justify-items", name.replace(/(\w+)-safe/, "safe $1")]]);
  }
  const justifySelf: Record<string, string> = {
    auto: "auto",
    start: "flex-start",
    end: "flex-end",
    center: "center",
    "end-safe": "safe flex-end",
    "center-safe": "safe center",
    stretch: "stretch",
  };
  for (const [name, value] of Object.entries(justifySelf)) staticUtility(`justify-self-${name}`, [["justify-self", value]]);
  const items: Record<string, string> = {
    start: "flex-start",
    end: "flex-end",
    "end-safe": "safe flex-end",
    center: "center",
    "center-safe": "safe center",
    baseline: "baseline",
    "baseline-last": "last baseline",
    stretch: "stretch",
  };
  for (const [name, value] of Object.entries(items)) staticUtility(`items-${name}`, [["align-items", value]]);
  const content: Record<string, string> = {
    normal: "normal",
    center: "center",
    start: "flex-start",
    end: "flex-end",
    "center-safe": "safe center",
    "end-safe": "safe flex-end",
    between: "space-between",
    around: "space-around",
    evenly: "space-evenly",
    baseline: "baseline",
    stretch: "stretch",
  };
  for (const [name, value] of Object.entries(content)) staticUtility(`content-${name}`, [["align-content", value]]);
  const self: Record<string, string> = {
    auto: "auto",
    start: "flex-start",
    end: "flex-end",
    center: "center",
    stretch: "stretch",
    baseline: "baseline",
    "end-safe": "safe flex-end",
    "center-safe": "safe center",
    "baseline-last": "last baseline",
  };
  for (const [name, value] of Object.entries(self)) staticUtility(`self-${name}`, [["align-self", value]]);
  const safe = (name: string) => name.replace(/(\w+)-safe/, "safe $1");
  for (const name of ["center", "start", "end", "center-safe", "end-safe", "between", "around", "evenly", "baseline", "stretch"]) {
    staticUtility(`place-content-${name}`, [
      ["place-content", ["between", "around", "evenly"].includes(name) ? `space-${name}` : safe(name)],
    ]);
  }
  for (const name of ["center", "start", "end", "center-safe", "end-safe", "baseline", "stretch"]) {
    staticUtility(`place-items-${name}`, [["place-items", safe(name)]]);
  }
  for (const name of ["auto", "start", "end", "center", "end-safe", "center-safe", "stretch"]) {
    staticUtility(`place-self-${name}`, [["place-self", safe(name)]]);
  }

  // Overflow, overscroll, scroll
  for (const value of ["auto", "hidden", "clip", "visible", "scroll"]) {
    staticUtility(`overflow-${value}`, [["overflow", value]]);
    staticUtility(`overflow-x-${value}`, [["overflow-x", value]]);
    staticUtility(`overflow-y-${value}`, [["overflow-y", value]]);
  }
  for (const value of ["auto", "contain", "none"]) {
    staticUtility(`overscroll-${value}`, [["overscroll-behavior", value]]);
    staticUtility(`overscroll-x-${value}`, [["overscroll-behavior-x", value]]);
    staticUtility(`overscroll-y-${value}`, [["overscroll-behavior-y", value]]);
  }
  staticUtility("scroll-auto", [["scroll-behavior", "auto"]]);
  staticUtility("scroll-smooth", [["scroll-behavior", "smooth"]]);

  // Padding
  const paddings: Array<[string, string[]]> = [
    ["p", ["padding"]],
    ["px", ["padding-inline"]],
    ["py", ["padding-block"]],
    ["ps", ["padding-inline-start"]],
    ["pe", ["padding-inline-end"]],
    ["pbs", ["padding-block-start"]],
    ["pbe", ["padding-block-end"]],
    ["pt", ["padding-top"]],
    ["pr", ["padding-right"]],
    ["pb", ["padding-bottom"]],
    ["pl", ["padding-left"]],
  ];
  for (const [root, properties] of paddings) {
    u.functional(root, (c) => {
      const value =
        c.value?.kind === "named" && c.value.value === "px" ? "1px" : resolve(c, { themeKeys: ["--padding", "--spacing"], spacing: true });
      return value === null ? null : properties.map((p) => decl(p, value));
    });
  }
}
