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
  test("the Turbopack loader in the Next.js config", () => {
    const config = 'export default { turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } } };';
    const root = project({ "package.json": V4, "next.config.ts": config, "a.css": '@import "tailwindcss";' });
    expect(after(root)["next.config.ts"]).toBe(config.replace("@tailwindcss/", "@whirlwindcss/core/"));
    expect(planMigration(root).byHand).toEqual([]);
  });
  test("the command in package.json scripts", () => {
    const scripts = { css: "npx @tailwindcss/cli -i a.css -o b.css --watch", dev: "vite", lint: "echo tailwindcss" };
    const root = project({ "package.json": JSON.stringify({ devDependencies: { tailwindcss: "4.0.0" }, scripts }) });
    expect(JSON.parse(after(root)["package.json"]).scripts).toEqual({
      ...scripts,
      css: "npx @whirlwindcss/core -i a.css -o b.css --watch",
    });
  });
});

describe("migrate: careful with what it changes", () => {
  const scripts = (written: Record<string, string>) => {
    const { edits, byHand } = planMigration(
      project({ "package.json": JSON.stringify({ scripts: written }, null, 2), "a.css": '@import "tailwindcss";' }),
    );
    const file = edits.find((one) => one.file === "package.json");
    return { scripts: file ? JSON.parse(file.after).scripts : written, byHand: byHand.filter((one) => one.file === "package.json") };
  };
  test("every way to run the command", () => {
    const pairs = {
      "tailwindcss --watch -i a.css -o b.css": "whirlwind --watch -i a.css -o b.css",
      "npx @tailwindcss/cli@latest --minify -i a.css -o b.css": "npx @whirlwindcss/core --minify -i a.css -o b.css",
      "pnpm dlx @tailwindcss/cli -i a.css -o b.css": "pnpm dlx @whirlwindcss/core -i a.css -o b.css",
      "npx --yes tailwindcss -i a.css -o b.css": "npx --yes @whirlwindcss/core -i a.css -o b.css",
      "pnpm exec tailwindcss -i a.css -o b.css": "pnpm exec whirlwind -i a.css -o b.css",
      "NODE_ENV=production tailwindcss -i a.css -o b.css && node x.js -q":
        "NODE_ENV=production whirlwind -i a.css -o b.css && node x.js -q",
      'concurrently "vite" "tailwindcss -i a.css -o b.css -w"': 'concurrently "vite" "whirlwind -i a.css -o b.css -w"',
      "node tools/tailwindcss.js -i x": "node tools/tailwindcss.js -i x",
    };
    for (const [before, after] of Object.entries(pairs)) expect(scripts({ css: before })).toEqual({ scripts: { css: after }, byHand: [] });
  });
  test("a command it cannot change stops the move", () => {
    const { byHand } = scripts({ dev: "vite", css: "tailwindcss -i a.css -o b.css --map" });
    expect(byHand).toEqual([{ file: "package.json", line: 4, isBlocking: true, what: expect.stringContaining('the script "css"') }]);
  });
  test("nothing else in package.json", () => {
    const text = JSON.stringify({
      description: "run tailwindcss -i yourself",
      scripts: { css: "tailwindcss -i a -o b" },
      peerDependenciesMeta: { "@tailwindcss/postcss": { optional: true } },
    });
    const root = project({ "package.json": text, "a.css": '@import "tailwindcss";' });
    expect(after(root)["package.json"]).toBe(text.replace('"tailwindcss -i a', '"whirlwind -i a'));
  });
  test("a plugin name that is used more than once stays", () => {
    const config =
      'import tailwindcss from "@tailwindcss/vite";\nconst css = [tailwindcss];\nexport default { plugins: css.map((one) => one()) };';
    const root = project({ "package.json": V4, "vite.config.js": config });
    expect(after(root)["vite.config.js"]).toBe(config.replace("@tailwindcss/vite", "@whirlwindcss/core/vite"));
  });
  test("other ways to write the import", () => {
    for (const written of ['@import url("tailwindcss");', "@import 'tailwindcss'"]) {
      const root = project({ "package.json": V4, "a.css": `.a{}\n${written}` });
      expect(after(root)["a.css"]).toBe('.a{}\n@import "@whirlwindcss/core";');
    }
  });
  test("a file that is not UTF-8 stays as it is", () => {
    const root = project({ "package.json": V4 });
    writeFileSync(join(root, "a.css"), Buffer.from('@import "tailwindcss"; /* caf\xe9 */', "latin1"));
    const { edits, byHand } = planMigration(root);
    expect(edits).toEqual([]);
    expect(byHand[0]).toMatchObject({ file: "a.css", isBlocking: true, what: expect.stringContaining("UTF-8") });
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
  test("names what it does not change in other files", () => {
    const root = project({
      "package.json": V4,
      "a.css": '@import "tailwindcss";',
      "vite.base.ts": '\nimport tw from "@tailwindcss/vite";',
      "x.vue": '<template>\n<p>@import "tailwindcss"</p></template>\n<style>\n@import "tailwindcss";\n</style>',
      "main.js": 'import "tailwindcss/index.css";\nconst text = "tailwindcss";',
      "b.scss": '@import "tailwindcss";',
    });
    const found = planMigration(root).byHand.map(({ file, line, isBlocking }) => `${file}:${line}${isBlocking ? " blocks" : ""}`);
    expect(found.sort()).toEqual(["a.css:1", "b.scss:1 blocks", "main.js:1", "vite.base.ts:2", "x.vue:4 blocks"]);
  });
  test("a Tailwind v3 project is sent to Tailwind's own tool first", () => {
    const old: Array<Record<string, string>> = [
      { "package.json": '{"devDependencies":{"tailwindcss":"^3.4.1"}}', "a.css": "" },
      { "package.json": "{}", "a.css": "@tailwind base;" },
      { "package.json": '{"devDependencies":{"tailwindcss":"^3"}}', "a.scss": "" },
      { "package.json": "{}", "a.scss": "@tailwind base;" },
      { "package.json": '{"devDependencies":{"tailwindcss":"catalog:"}}', "tailwind.config.js": "" },
      { "package.json": V4, "a.css": '@import "tailwindcss";', "old/package.json": '{"devDependencies":{"tailwindcss":"~3.4"}}' },
    ];
    for (const files of old) expect(() => planMigration(project(files))).toThrow("npx @tailwindcss/upgrade");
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
  test("changes nothing when part of it would break, or git could not undo it", () => {
    const start = (files: Record<string, string>) => {
      const root = project({ "package.json": V4, "vite.config.js": 'import t from "@tailwindcss/vite";', ...files });
      git(root, "init");
      git(root, "add", "-A");
      git(root, "commit", "-m", "x");
      return root;
    };
    const split = start({ "a.css": '@import "tailwindcss/theme.css" layer(theme);' });
    expect(() => writePlan(split, planMigration(split))).toThrow("a.css:1");
    const ignored = start({ ".gitignore": "own", "a.css": '@import "tailwindcss";', "own/b.css": '@import "tailwindcss";' });
    expect(() => writePlan(ignored, planMigration(ignored))).toThrow("own/b.css");
    const hidden = start({ "a.css": '@import "tailwindcss";' });
    git(hidden, "config", "status.showUntrackedFiles", "no");
    writeFileSync(join(hidden, "new.css"), '@import "tailwindcss";');
    expect(() => writePlan(hidden, planMigration(hidden))).toThrow("Commit");
    for (const root of [split, ignored, hidden]) expect(readFileSync(join(root, "vite.config.js"), "utf8")).toContain("@tailwindcss/vite");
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
