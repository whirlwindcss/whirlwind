import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import postcss from "postcss";
import whirlwind from "../src/postcss";

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
});

function project(files: Record<string, string>) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-postcss-")));
  folders.push(root);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  const run = (css: string) => postcss([whirlwind({ base: root })]).process(css, { from: join(root, "app/globals.css") });
  return { root, run };
}

describe("PostCSS plugin", () => {
  test("adds the CSS for the classes in the project", async () => {
    const { run } = project({ "app/page.tsx": '<p className="p-7" />', "node_modules/x/a.js": '"p-8"' });
    const { css } = await run('@import "@whirlwindcss/core"; .mine { @apply underline; }');
    expect(css).toContain(".p-7 {");
    expect(css).toContain("text-decoration-line: underline");
    expect(css).not.toContain(".p-8 {");
  });
  test("tells the bundler which files matter", async () => {
    const { root, run } = project({ "app/page.tsx": "", "app/theme.css": "@theme { --color-brand: red; }" });
    const { messages } = await run('@import "@whirlwindcss/core"; @import "./theme.css";');
    const files = messages.filter(({ type }) => type === "dependency").map(({ file }) => file);
    expect(files).toEqual([join(root, "app/theme.css"), join(root, "app/page.tsx")]);
    expect(messages.filter(({ type }) => type === "dir-dependency").map(({ dir }) => dir)).toEqual([root]);
  });
  test("also watches a folder named with a pattern", async () => {
    const { root, run } = project({ "app/page.tsx": "" });
    mkdirSync(join(root, "node_modules/x"), { recursive: true });
    writeFileSync(join(root, "node_modules/x/a.html"), '<p class="p-9">');
    const { css, messages } = await run('@import "@whirlwindcss/core" source(none); @source "../node_modules/x/*.html";');
    expect(css).toContain(".p-9 {");
    expect(messages.filter(({ type }) => type === "dir-dependency")).toMatchObject([{ dir: join(root, "node_modules/x"), glob: "*" }]);
  });
  test("leaves other stylesheets as they are", async () => {
    const { run } = project({ "app/page.tsx": "p-7" });
    const css = '.a { color: red }\n@import "./b.css";';
    const result = await run(css);
    expect(result.css).toBe(css);
    expect(result.messages).toEqual([]);
  });
  test("warns about a path that finds nothing, and @apply where it cannot work", async () => {
    const { run } = project({ "app/page.tsx": "" });
    expect((await run('@import "@whirlwindcss/core"; @source "../nope";')).warnings()[0].text).toContain(
      '@source "../nope" finds no files',
    );
    expect((await run(".a { @apply p-1; }")).warnings()[0].text).toContain("only work in the stylesheet that imports @whirlwindcss/core");
  });
  test("a mistake stops the build", async () => {
    const { run } = project({ "app/page.tsx": "" });
    await expect(run('@import "@whirlwindcss/core"; @themes nowhere;').then()).rejects.toThrow("nowhere");
  });
});
