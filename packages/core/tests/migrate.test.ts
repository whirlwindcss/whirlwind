import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describePlan, writePlan } from "../src/cli/migrate";
import { planMigration } from "../src/migrate/plan";

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
});
function project(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "whirlwind-migrate-"));
  folders.push(root);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}
const V4 = JSON.stringify({ devDependencies: { tailwindcss: "^4.1.0", "@tailwindcss/vite": "^4.1.0" } });
const after = (root: string) => Object.fromEntries(planMigration(root).edits.map(({ file, after }) => [file, after]));

describe("migrate: what it changes", () => {
  test("the import, keeping everything else and the folder it reads", () => {
    const root = project({
      "package.json": V4,
      "a.css": '/* @import "tailwindcss"; */\r\n@import "tailwindcss";\r\n@theme { --color-brand: red; }\r\n',
      "b.css": "@import 'tailwindcss' source(\"../src\");",
      "c.css": ".a { color: red }",
    });
    expect(after(root)).toEqual({
      "a.css": '/* @import "tailwindcss"; */\r\n@import "@whirlwindcss/core";\r\n@theme { --color-brand: red; }\r\n',
      "b.css": '@import "@whirlwindcss/core" source("../src");',
    });
  });
  test("the Vite plugin", () => {
    const root = project({
      "package.json": V4,
      "vite.config.ts":
        "import react from 'x';\nimport tailwindcss from '@tailwindcss/vite';\nexport default { plugins: [react(), tailwindcss()] };",
      "astro.config.mjs": 'import tw from "@tailwindcss/vite";\nexport default { vite: { plugins: [tw()] } };',
    });
    expect(after(root)).toEqual({
      "vite.config.ts":
        "import react from 'x';\nimport whirlwind from '@whirlwindcss/core/vite';\nexport default { plugins: [react(), whirlwind()] };",
      "astro.config.mjs": 'import tw from "@whirlwindcss/core/vite";\nexport default { vite: { plugins: [tw()] } };',
    });
  });
  test("the PostCSS plugin, wherever it is set up", () => {
    const root = project({
      "package.json": JSON.stringify({
        devDependencies: { "@tailwindcss/postcss": "^4" },
        postcss: { plugins: { "@tailwindcss/postcss": {} } },
      }),
      "apps/web/postcss.config.mjs": 'export default { plugins: { "@tailwindcss/postcss": {} } };',
      ".postcssrc.json": '{ "plugins": { "@tailwindcss/postcss": {} } }',
    });
    const files = after(root);
    expect(files["apps/web/postcss.config.mjs"]).toBe('export default { plugins: { "@whirlwindcss/core/postcss": {} } };');
    expect(files[".postcssrc.json"]).toContain("@whirlwindcss/core/postcss");
    // The dependency stays until the project is known to work.
    expect(JSON.parse(files["package.json"])).toEqual({
      devDependencies: { "@tailwindcss/postcss": "^4" },
      postcss: { plugins: { "@whirlwindcss/core/postcss": {} } },
    });
  });
  test("the command in package.json scripts", () => {
    const scripts = { css: "npx @tailwindcss/cli -i a.css -o b.css --watch", dev: "vite", lint: "echo tailwindcss" };
    const root = project({ "package.json": JSON.stringify({ devDependencies: { tailwindcss: "4.0.0" }, scripts }) });
    expect(JSON.parse(after(root)["package.json"]).scripts).toEqual({ ...scripts, css: "npx whirlwind -i a.css -o b.css --watch" });
  });
});

describe("migrate: what it leaves to you", () => {
  test("lists what has no counterpart, with its place", () => {
    const root = project({
      "package.json": V4,
      "a.css": '@import "tailwindcss" prefix(tw);\n@plugin "@tailwindcss/typography";\n@config "./x.js";\n/* @plugin "no" */',
      "b.css": '@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);',
      "c.css": '@import "tailwindcss";\n@plugin "tailwindcss-animate";',
      "postcss.config.js": '"@tailwindcss/postcss"',
      "x.vue": '<style>\n@reference "./a.css";\n</style>',
    });
    const { byHand, edits } = planMigration(root);
    expect(byHand.map(({ file, line }) => `${file}:${line}`)).toEqual([
      "a.css:1",
      "a.css:2",
      "a.css:3",
      "b.css:1",
      "b.css:2",
      "c.css:2",
      "x.vue:2",
    ]);
    expect(byHand[5].what).toContain("tw-animate-css");
    expect(edits.map(({ file }) => file)).toEqual(["c.css", "postcss.config.js"]);
  });
  test("names the classes that would do nothing", () => {
    const root = project({
      "package.json": V4,
      "a.css": '@import "tailwindcss";\n.mine { color: red }',
      "a.html": '<p class="p-1 mine prose prose-lg">',
      "b.html": '<p class="prose">',
    });
    expect(planMigration(root).unknown).toEqual([
      { name: "prose", count: 2 },
      { name: "prose-lg", count: 1 },
    ]);
  });
  test("a class that one of several stylesheets makes is not unknown", () => {
    const root = project({
      "package.json": V4,
      "vite.config.ts": 'import tailwindcss from "@tailwindcss/vite";',
      "a/a.css": '@import "tailwindcss";\n@theme { --color-one: red; }',
      "b/b.css": '@import "tailwindcss";\n@theme { --color-two: red; }',
      "a/a.html": '<p class="bg-one bg-two bg-three">',
    });
    expect(planMigration(root).unknown).toEqual([{ name: "bg-three", count: 1 }]);
    expect(planMigration(root).byHand).toEqual([]);
  });
  test("points out a name that Whirlwind uses too", () => {
    const root = project({ "package.json": V4, "a.css": '@import "tailwindcss";\n.pressed { color: red }\n.press { color: red }' });
    const found = planMigration(root).byHand.filter(({ what }) => what.includes("as well"));
    expect(found).toEqual([{ file: "a.css", line: 3, what: expect.stringContaining("a class named press as well") }]);
  });
  test("a project where nothing runs Tailwind", () => {
    const root = project({ "package.json": V4, "a.css": '@import "tailwindcss";' });
    expect(planMigration(root).byHand[0].what).toContain("Nothing here seems to run Tailwind");
  });
  test("a stylesheet that would not compile is said, not hidden", () => {
    const root = project({ "package.json": V4, "a.css": '@import "tailwindcss";\n.a { @apply nope-1; }' });
    expect(planMigration(root).byHand.at(-1)).toMatchObject({ file: "a.css", what: expect.stringContaining('unknown class "nope-1"') });
  });
  test("a Tailwind v3 project is sent to Tailwind's own tool first", () => {
    for (const files of [
      { "package.json": '{"devDependencies":{"tailwindcss":"^3.4.1"}}', "a.css": "" },
      { "package.json": "{}", "a.css": "@tailwind base;" },
    ])
      expect(() => planMigration(project(files))).toThrow("npx @tailwindcss/upgrade");
  });
  test("a project without Tailwind", () => {
    expect(() => planMigration(project({ "a.css": ".a{}" }))).toThrow("Nothing here uses Tailwind");
  });
  test("a package.json that cannot be read is said", () => {
    expect(() => planMigration(project({ "package.json": "{" }))).toThrow("package.json");
  });
});

describe("migrate: writing", () => {
  const git = (cwd: string, ...args: string[]) =>
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "core.autocrlf=false", ...args], { cwd });

  test("needs a clean git folder", () => {
    const root = project({ "package.json": V4, "a.css": '@import "tailwindcss";' });
    const plan = planMigration(root);
    expect(() => writePlan(root, plan)).toThrow("git");
    git(root, "init");
    expect(() => writePlan(root, plan)).toThrow("Commit");
    git(root, "add", "-A");
    git(root, "commit", "-m", "x");
    writePlan(root, plan);
    expect(readFileSync(join(root, "a.css"), "utf8")).toBe('@import "@whirlwindcss/core";');
    expect(() => planMigration(root)).toThrow("already uses Whirlwind");
  });
  test("shows each change and the commands for this package manager", () => {
    const root = project({ "package.json": V4, "pnpm-lock.yaml": "", "a.css": '@import "tailwindcss";' });
    const text = describePlan(planMigration(root), false);
    expect(text).toContain('a.css:1\n    - @import "tailwindcss";\n    + @import "@whirlwindcss/core";');
    expect(text).toContain("pnpm add -D @whirlwindcss/core");
    expect(text).toContain("migrate --write");
    expect(text).toContain("pnpm remove @tailwindcss/vite");
  });
});
