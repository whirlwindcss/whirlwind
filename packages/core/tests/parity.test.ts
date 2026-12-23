import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { compile as tailwindCompile } from "tailwindcss";
import { compile } from "../src/index";
import { rulesOnly, score } from "./parity";

test("every scoreboard class matches Tailwind CSS output exactly", async () => {
  const misses = (await score()).filter((result) => !result.ok).map((result) => result.candidate);
  expect(misses).toEqual([]);
}, 120_000);

test.each([
  "min-[calc(10rem-2px)] min-[calc(1rem*2)] min-[600px] md min-[clamp(1rem,2vw,3rem)] sm min-[.5rem] min-[theme(--breakpoint-md)] min-[--spacing(100)]",
  "max-[calc(10rem-2px)] max-[600px] max-md max-[clamp(1rem,2vw,3rem)] max-lg max-[calc(1rem*2)] max-[theme(--breakpoint-md)]",
  "@min-[calc(10rem-2px)] @min-[--spacing(4)] @md @min-lg @min-[theme(--container-lg)] @min-[20rem]",
  "@max-[theme(--container-lg)] @max-[20rem] @max-md",
])("breakpoints used together come out in Tailwind's order: %s", async (variants) => {
  const input = `${readFileSync(Bun.resolveSync("tailwindcss/theme.css", import.meta.dir), "utf8")}\n@tailwind utilities;`;
  const classes = variants.split(" ").map((variant) => `${variant}:flex`);
  expect(rulesOnly(compile(input).build(classes))).toBe(rulesOnly((await tailwindCompile(input)).build(classes)));
});

const named = (variant: string) =>
  rulesOnly(compile("@theme { --breakpoint-md: 48rem; }\n@tailwind utilities;").build([`${variant}:flex`]));
test.each(["min-[calc(1rem*2)]/name", "max-[clamp(1rem,2vw,3rem)]/name"])("%s makes no CSS, as in Tailwind", (variant) => {
  expect(named(variant)).toBe("");
});
// Tailwind gives none for these either. They did in 0.4.0, so taking them away waits for 0.5.0.
test.each(["min-[40rem]/name", "min-md/name", "max-[40rem]/name", "max-md/name"])("%s still makes CSS", (variant) => {
  expect(named(variant)).toContain("@media (width");
});
