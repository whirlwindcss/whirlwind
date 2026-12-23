import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describePlan } from "../../../packages/core/src/cli/migrate";
import { compile } from "../../../packages/core/src/compile";
import { planMigration } from "../../../packages/core/src/migrate/plan";
import { rank } from "../src/client/search";
import { componentNames } from "../src/component-source";
import { curvePath } from "../src/curve";
import { homeBody as renderHome } from "../src/home";
import { MIGRATE_OUTPUT, TAILWIND_ONLY, WITH_WHIRLWIND } from "../src/home-sections";
import { page } from "../src/html";
import { renderDoc } from "../src/markdown";
import { MOTION_NOTES } from "../src/motion-notes";
import { buildReference } from "../src/reference";
import { THEMES, themeMenu } from "../src/theme-menu";

const homeBody = renderHome([{ login: "ada", picture: "/contributors/ada.png" }]);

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

describe("the homepage", () => {
  test("has one heading at the top and both ways in", () => {
    expect(homeBody.match(/<h1/g)).toHaveLength(1);
    for (const href of ["/docs/installation/", "/docs/classes/", "/themes/", "/play/"]) expect(homeBody).toContain(`href="${href}"`);
  });
  test("leads to the MCP server from the first screen", () => {
    const [first] = homeBody.split("</section>");
    expect(first).toMatch(/<a href="\/docs\/ai\/#[^"]+"[^>]*>MCP server<\/a>/);
  });
  test("has an app with three tabs, where every button opens or closes something that is there", () => {
    const section = homeBody.split("<section").find((part) => part.includes("feel right</span>")) ?? "";
    expect([...section.matchAll(/type="radio" name="home-app"/g)]).toHaveLength(3);
    const targets = [...section.matchAll(/ (?:popovertarget|commandfor)="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(targets).size).toBeGreaterThan(2);
    for (const id of targets) expect(section).toContain(` id="${id}"`);
    // A button that does nothing would make the app feel broken. In a dialog, every button closes it.
    const outside = section.replace(/<form method="dialog"[\s\S]*?<\/form>/g, "");
    for (const [button] of outside.matchAll(/<button\b[^>]*>/g)) expect(button).toMatch(/ (popovertarget|commandfor)="/);
  });
  test("adds the task when Enter is pressed in the new task dialog", () => {
    const form = homeBody.match(/<dialog id="home-new-task"[\s\S]*?<\/dialog>/)?.[0] ?? "";
    // Enter presses the first button that submits, which is every button without a type.
    const submit = [...form.matchAll(/<button\b([^>]*)>([^<]*)/g)].find(([, attributes]) => !attributes?.includes('type="button"'));
    expect(submit?.[2]).toBe("Add task");
  });
  test("counts the components there are", () => {
    expect(homeBody).toContain(`${componentNames().length} components`);
    const css = readFileSync(join(import.meta.dir, "../../../packages/core/src/components.css"), "utf8");
    const names = [...css.matchAll(/^@utility ([a-z-]+) \{/gm)].map(([, name]) => name);
    // btn-primary is a variation of btn. file-input stands on its own.
    const all = names.filter((name) => !names.some((base) => name.startsWith(`${base}-`)));
    expect(componentNames().toSorted()).toEqual(all.toSorted());
  });
  test("shows what migrate really prints", () => {
    const project = mkdtempSync(join(tmpdir(), "whirlwind-home-"));
    try {
      mkdirSync(join(project, "src"));
      writeFileSync(join(project, "package.json"), '{"devDependencies":{"tailwindcss":"^4.1.0","@tailwindcss/vite":"^4.1.0"}}');
      writeFileSync(join(project, "src/app.css"), '@import "tailwindcss";\n');
      writeFileSync(
        join(project, "vite.config.ts"),
        'import tailwindcss from "@tailwindcss/vite";\n\nexport default { plugins: [tailwindcss()] };\n',
      );
      expect(describePlan(planMigration(project), false).trim()).toStartWith(MIGRATE_OUTPUT);
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });
  test("compares classes that all exist, and Tailwind's side uses none of ours", () => {
    const { utilities, build } = compile('@import "@whirlwindcss/core";\n@themes light;');
    for (const name of `${TAILWIND_ONLY} ${WITH_WHIRLWIND}`.split(" ")) expect([name, build([name]) !== build([])]).toEqual([name, true]);
    for (const name of TAILWIND_ONLY.split(" ")) expect(utilities.additions.has(name.split(":").at(-1) ?? "")).toBe(false);
  });
});

describe("the theme menu", () => {
  test("offers every theme once, plus following the device", () => {
    expect([...themeMenu.matchAll(/type="radio" name="theme" value="([^"]*)"/g)].map((match) => match[1])).toEqual(["", ...THEMES]);
  });
  test("ends with a way to make your own", () => {
    expect(themeMenu.lastIndexOf('href="/themes/"')).toBeGreaterThan(themeMenu.lastIndexOf('type="radio"'));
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

test("every class named in the overview and the motion notes is real", () => {
  const compiler = compile('@import "@whirlwindcss/core";');
  const nothing = compiler.build([]);
  const names = [...buildReference().flatMap((family) => family.samples), ...Object.keys(MOTION_NOTES)];
  expect(names.filter((name) => compiler.build([name]) === nothing)).toEqual([]);
});

test("every Whirlwind class in the reference says what it does", () => {
  const [motion] = buildReference();
  const names = [...motion.fixed, ...motion.valued.flatMap((group) => group.rows)].map((row) => row.name);
  expect(names.filter((name) => !(name in MOTION_NOTES))).toEqual([]);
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
