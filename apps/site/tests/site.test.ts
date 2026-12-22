import { describe, expect, test } from "bun:test";
import { rank } from "../src/client/search";
import { curvePath } from "../src/curve";
import { homeBody } from "../src/home";
import { page } from "../src/html";
import { renderDoc } from "../src/markdown";
import { buildReference } from "../src/reference";
import { THEMES, themeMenu } from "../src/theme-menu";

describe("search ranking", () => {
  const entries = [
    { t: "spring-bouncy", u: "/c", k: "Class" },
    { t: "Springs", u: "/g", k: "Guide" },
    { t: "spring", u: "/s", k: "Class" },
    { t: "flex", u: "/f", k: "Class" },
  ];
  test("exact match, then guides, then longer classes", () => {
    expect(rank(entries, "spring").map((e) => e.u)).toEqual(["/s", "/g", "/c"]);
  });
  test("every word must match, and an empty query finds nothing", () => {
    expect(rank(entries, "spring boun").map((e) => e.u)).toEqual(["/c"]);
    expect(rank(entries, "  ")).toEqual([]);
  });
});

test("the homepage is one screen with one heading and both ways in", () => {
  expect(homeBody.match(/<h1/g)).toHaveLength(1);
  expect(homeBody).not.toContain("<h2");
  for (const href of ["/docs/installation/", "/docs/classes/whirlwind-motion/"]) expect(homeBody).toContain(`href="${href}"`);
});

describe("the theme menu", () => {
  test("offers every theme once, plus following the device", () => {
    expect([...themeMenu.matchAll(/type="radio" name="theme" value="([^"]*)"/g)].map((match) => match[1])).toEqual(["", ...THEMES]);
  });
  test("a saved theme is only used when it is one of ours", () => {
    expect(page({ title: "T", description: "D", body: "" })).toContain(`if(${JSON.stringify(THEMES)}.includes(t))`);
  });
});

test("the curve starts at rest and ends on target", () => {
  expect(curvePath(0.3)).toStartWith("M0.0 164.0L");
  expect(curvePath(0.3)).toEndWith("L320.0 72.0");
});

describe("docs", () => {
  test("reads title, description, headings and widgets", () => {
    const doc = renderDoc("# T\n\nAbout.\n\n## A `b` c\n\n{{w}}\n", { w: "<hr>" });
    expect(doc).toMatchObject({ title: "T", description: "About.", headings: [{ id: "a-b-c", depth: 2 }] });
    expect(doc.html).toContain("<hr>");
  });
  test("rejects a missing title and an unknown widget", () => {
    expect(() => renderDoc("no title")).toThrow("must start with");
    expect(() => renderDoc("# T\n\nAbout.\n\n{{nope}}\n")).toThrow("Unknown widget");
  });
});

test("the class reference covers every family, with CSS for each row", () => {
  const reference = buildReference();
  expect(reference).toHaveLength(11);
  for (const page of reference) {
    const rows = [...page.fixed, ...page.valued.flatMap((group) => group.rows)];
    expect(rows.length).toBeGreaterThan(5);
    expect(new Set(rows.map((row) => row.name)).size).toBe(rows.length);
    expect(rows.every((row) => row.css.length > 0 && !row.css.includes("--tw-sort"))).toBe(true);
  }
});
