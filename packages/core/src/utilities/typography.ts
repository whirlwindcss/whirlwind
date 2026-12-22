import type { Modifier } from "../candidate";
import { decl } from "../css";
import { inferDataType, isPositiveInteger } from "./infer-type";
import type { Kit } from "./kit";
import type { Output } from "./registry";
import { decoration, fontExtras, generatedContent, lists, numericVariants, textLayout } from "./typography-extras";

/** Typography utilities. */
export function typography(kit: Kit): void {
  const { u, theme, isInteger, isSpacingMultiple, looksLike, one, many, staticUtility, resolve, colorUtility } = kit;

  u.property("--tw-font-weight");
  u.property("--tw-leading");
  u.property("--tw-tracking");

  staticUtility("text-left", [["text-align", "left"]]);
  staticUtility("text-center", [["text-align", "center"]]);
  staticUtility("text-right", [["text-align", "right"]]);
  staticUtility("text-justify", [["text-align", "justify"]]);
  staticUtility("text-start", [["text-align", "start"]]);
  staticUtility("text-end", [["text-align", "end"]]);

  // text-lg and text-lg/7: size with its paired line-height.
  u.functional("text", (c) => {
    if (!c.value || c.negative) return null;
    if (c.value.kind === "arbitrary") {
      if (c.value.dataType === "color" || (!c.value.dataType && looksLike(c.value.value, "color"))) return null;
      if (c.value.dataType && c.value.dataType !== "length" && c.value.dataType !== "absolute-size" && c.value.dataType !== "relative-size")
        return null;
      const size = c.value.value;
      return leading(c.modifier, [decl("font-size", size)]);
    }
    const name = theme.resolveName(c.value.value, ["--text"]);
    if (!name) return null;
    const nodes = [decl("font-size", theme.reference(name))];
    if (c.modifier) return leading(c.modifier, nodes);
    const lineHeight = theme.companion(name, "line-height");
    if (lineHeight) nodes.push(decl("line-height", `var(--tw-leading, ${lineHeight})`));
    for (const extra of ["letter-spacing", "font-weight"]) {
      const value = theme.companion(name, extra);
      if (value) nodes.push(decl(extra, `var(--tw-${extra === "letter-spacing" ? "tracking" : "font-weight"}, ${value})`));
    }
    return nodes;
  });
  function leading(modifier: Modifier | null, nodes: Output): Output | null {
    if (!modifier) return nodes;
    const value =
      modifier.kind === "arbitrary"
        ? modifier.value
        : (theme.resolve(modifier.value, ["--leading"]) ??
          (isSpacingMultiple(modifier.value) ? `calc(var(--spacing) * ${modifier.value})` : null));
    return value ? [...nodes, decl("line-height", value)] : null;
  }
  colorUtility("text", ["--text-color", "--color"], (value) => one("color", value));

  u.functional("font", (c) => {
    if (!c.value || c.modifier) return null;
    if (c.value.kind === "arbitrary") {
      const value = c.value.value;
      const type = c.value.dataType ?? inferDataType(value, ["number", "generic-name", "family-name"]);
      if (type === "family-name" || type === "generic-name") return one("font-family", value);
      return [decl("--tw-font-weight", value), decl("font-weight", value)];
    }
    const family = theme.resolve(c.value.value, ["--font"]);
    if (family) {
      const name = `--font-${c.value.value}`;
      const nodes = [decl("font-family", family)];
      const features = theme.companion(name, "font-feature-settings");
      if (features) nodes.push(decl("font-feature-settings", features));
      const variations = theme.companion(name, "font-variation-settings");
      if (variations) nodes.push(decl("font-variation-settings", variations));
      return nodes;
    }
    const weight = theme.resolve(c.value.value, ["--font-weight"]) ?? (isInteger(c.value.value) ? c.value.value : null);
    return weight ? [decl("--tw-font-weight", weight), decl("font-weight", weight)] : null;
  });

  staticUtility("leading-px", [
    ["--tw-leading", "1px"],
    ["line-height", "1px"],
  ]);
  u.functional("leading", (c) => {
    const value = resolve(c, { themeKeys: ["--leading"], spacing: true, named: { none: "1" } });
    return value === null ? null : [decl("--tw-leading", value), decl("line-height", value)];
  });
  u.functional("tracking", (c) => {
    const value = resolve(c, { themeKeys: ["--tracking"], negative: true });
    return value === null ? null : [decl("--tw-tracking", value), decl("letter-spacing", value)];
  });

  staticUtility("italic", [["font-style", "italic"]]);
  staticUtility("not-italic", [["font-style", "normal"]]);
  staticUtility("underline", [["text-decoration-line", "underline"]]);
  staticUtility("overline", [["text-decoration-line", "overline"]]);
  staticUtility("line-through", [["text-decoration-line", "line-through"]]);
  staticUtility("no-underline", [["text-decoration-line", "none"]]);
  staticUtility("uppercase", [["text-transform", "uppercase"]]);
  staticUtility("lowercase", [["text-transform", "lowercase"]]);
  staticUtility("capitalize", [["text-transform", "capitalize"]]);
  staticUtility("normal-case", [["text-transform", "none"]]);
  staticUtility("truncate", [
    ["overflow", "hidden"],
    ["text-overflow", "ellipsis"],
    ["white-space", "nowrap"],
  ]);
  staticUtility("text-ellipsis", [["text-overflow", "ellipsis"]]);
  staticUtility("text-clip", [["text-overflow", "clip"]]);
  for (const value of ["normal", "nowrap", "pre", "pre-line", "pre-wrap", "break-spaces"])
    staticUtility(`whitespace-${value}`, [["white-space", value]]);
  staticUtility("break-normal", [
    ["overflow-wrap", "normal"],
    ["word-break", "normal"],
  ]);
  staticUtility("break-words", [["overflow-wrap", "break-word"]]);
  staticUtility("break-all", [["word-break", "break-all"]]);
  staticUtility("break-keep", [["word-break", "keep-all"]]);
  staticUtility("wrap-anywhere", [["overflow-wrap", "anywhere"]]);
  staticUtility("wrap-break-word", [["overflow-wrap", "break-word"]]);
  staticUtility("wrap-normal", [["overflow-wrap", "normal"]]);
  for (const value of ["wrap", "nowrap", "balance", "pretty"]) staticUtility(`text-${value}`, [["text-wrap", value]]);
  staticUtility("antialiased", [
    ["-webkit-font-smoothing", "antialiased"],
    ["-moz-osx-font-smoothing", "grayscale"],
  ]);
  staticUtility("subpixel-antialiased", [
    ["-webkit-font-smoothing", "auto"],
    ["-moz-osx-font-smoothing", "auto"],
  ]);
  u.functional("line-clamp", (c) => {
    const value = resolve(c, { themeKeys: ["--line-clamp"], bare: (v) => (isPositiveInteger(v) ? v : null) });
    if (value !== null)
      return many([
        ["overflow", "hidden"],
        ["display", "-webkit-box"],
        ["-webkit-box-orient", "vertical"],
        ["-webkit-line-clamp", value],
      ]);
    if (c.value?.kind !== "named" || c.value.value !== "none" || c.modifier || c.negative) return null;
    return many([
      ["overflow", "visible"],
      ["display", "block"],
      ["-webkit-box-orient", "horizontal"],
      ["-webkit-line-clamp", "unset"],
    ]);
  });

  numericVariants(kit);
  decoration(kit);
  textLayout(kit);
  lists(kit);
  fontExtras(kit);
  generatedContent(kit);
}
