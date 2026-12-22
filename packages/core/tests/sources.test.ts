import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { checkProject } from "../src/cli/check";
import { compile } from "../src/compile";
import { inlineImports } from "../src/imports";
import { sourceFiles } from "../src/source-files";
import { expandBraces } from "../src/sources";

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** A throwaway monorepo. The app is in apps/web, and everything else sits beside it. */
function repo(files: Record<string, string>) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-repo-")));
  cleanups.push(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

const REPO = {
  "apps/web/index.html": "",
  "apps/web/src/page.tsx": "",
  "packages/ui/src/button.tsx": "",
  "packages/ui/src/button.test.tsx": "",
  "packages/ui/src/notes.txt": "",
  "packages/ui/node_modules/x/x.js": "",
  "packages/ui/dist/button.js": "",
  "packages/icons/src/icon.tsx": "",
};

/** Which files are read when apps/web/src/app.css holds `css`. */
function found(css: string, files: Record<string, string> = REPO): string[] {
  const root = repo(files);
  const cwd = join(root, "apps/web");
  return sourceFiles(cwd, css, join(cwd, "src/app.css"))
    .list()
    .map((file) => relative(root, file).replaceAll("\\", "/"));
}

const IMPORT = '@import "@whirlwindcss/core";';
const WEB = ["apps/web/index.html", "apps/web/src/page.tsx"];

describe("@source: which files are read", () => {
  test("the project itself, when nothing is said", () => {
    expect(found(IMPORT)).toEqual(WEB);
  });
  test("a neighboring package, without its dependencies and build output", () => {
    expect(found(`${IMPORT} @source "../../../packages/ui";`)).toEqual([
      ...WEB,
      "packages/ui/src/button.test.tsx",
      "packages/ui/src/button.tsx",
    ]);
  });
  test("a pattern, which may name any kind of file and any folder", () => {
    expect(found(`${IMPORT} @source "../../../packages/*/src/*.txt";`)).toEqual([...WEB, "packages/ui/src/notes.txt"]);
    expect(found(`${IMPORT} @source "../../../packages/ui/dist";`)).toEqual([...WEB, "packages/ui/dist/button.js"]);
    expect(found(`${IMPORT} @source "../../../packages/*/dist/**/*.js";`)).toEqual([...WEB, "packages/ui/dist/button.js"]);
    expect(found(`${IMPORT} @source '../../../packages/{ui,icons}/src/{icon,button}.tsx';`)).toEqual([
      ...WEB,
      "packages/icons/src/icon.tsx",
      "packages/ui/src/button.tsx",
    ]);
    expect(found(`${IMPORT} @source "../../../packages/*";`)).toContain("packages/icons/src/icon.tsx");
  });
  test("not what is left out", () => {
    const css = `${IMPORT} @source "../../../packages/ui"; @source not "../../../packages/ui/**/*.test.tsx"; @source not "../index.html";`;
    expect(found(css)).toEqual(["apps/web/src/page.tsx", "packages/ui/src/button.tsx"]);
  });
  test("another folder, or none, in place of the project", () => {
    expect(found('@import "@whirlwindcss/core" source("../src");')).toEqual(["apps/web/src/page.tsx"]);
    expect(found('@import "@whirlwindcss/core" source(none); @source "../index.html";')).toEqual(["apps/web/index.html"]);
  });
  test("a linked package, by either of its paths", () => {
    const root = repo(REPO);
    const cwd = join(root, "apps/web");
    mkdirSync(join(cwd, "node_modules/@acme"), { recursive: true });
    symlinkSync(join(root, "packages/ui"), join(cwd, "node_modules/@acme/ui"), "junction");
    const files = sourceFiles(cwd, `${IMPORT} @source "../node_modules/@acme/ui";`, join(cwd, "src/app.css"));
    expect(files.list()).toHaveLength(4);
    expect(files.has(join(root, "packages/ui/src/button.tsx"))).toBe(true);
    expect(files.has(join(root, "packages/icons/src/icon.tsx"))).toBe(false);
  });
  test("says when a path finds nothing", () => {
    const root = repo(REPO);
    const cwd = join(root, "apps/web");
    const files = sourceFiles(cwd, `${IMPORT} @source "../../packages/ui"; @source "../index.html";`, join(cwd, "src/app.css"));
    expect(files.empty()).toEqual(["../../packages/ui"]);
  });
  test("paths in an imported stylesheet start from that stylesheet", () => {
    const root = repo({ ...REPO, "packages/ui/theme.css": '@source "./src";' });
    const app = join(root, "apps/web/src/app.css");
    const css = inlineImports(`${IMPORT} @import "../../../packages/ui/theme.css";`, app);
    const files = sourceFiles(join(root, "apps/web"), css, app);
    expect(files.has(join(root, "packages/ui/src/button.tsx"))).toBe(true);
  });
});

describe("@source: what the compiler does with it", () => {
  test("it leaves the stylesheet, and the import still works with an option", () => {
    const css = compile('@import "@whirlwindcss/core" source("../src"); @source "../ui"; @source not "../ui/old";').build(["p-1"]);
    expect(css).toContain(".p-1 {");
    expect(css).not.toContain("source");
  });
  test("inline() adds classes, and not inline() takes them away", () => {
    const css = compile(`${IMPORT} @source inline("{hover:,}underline bg-red-{50,{100..300..100}}"); @source not inline("p-{1,2}");`).build(
      ["p-1", "p-3"],
    );
    for (const name of [".underline {", ".hover\\:underline:hover {", ".bg-red-50 {", ".bg-red-200 {", ".bg-red-300 {", ".p-3 {"])
      expect(css).toContain(name);
    for (const name of [".p-1 {", ".bg-red-400 {"]) expect(css).not.toContain(name);
  });
  test("a line it cannot read is an error, not silence", () => {
    expect(() => compile(`${IMPORT} @source ../ui;`)).toThrow('@source ../ui: put the path in quotes, like @source "../ui";');
  });
  test("one in a comment is only a comment", () => {
    expect(() => compile(`${IMPORT} /* @source ../ui; */`)).not.toThrow();
  });
  test("braces", () => {
    expect(expandBraces("a{b,c{1..3}}d")).toEqual(["abd", "ac1d", "ac2d", "ac3d"]);
    expect(expandBraces("{3..1}")).toEqual(["3", "2", "1"]);
    expect(expandBraces("{01..03}")).toEqual(["01", "02", "03"]);
    expect(expandBraces("plain")).toEqual(["plain"]);
    expect(() => expandBraces("{1..9999999}")).toThrow("too many");
    expect(() => expandBraces("{1..5..0}")).toThrow("step");
    expect(() => expandBraces("{a,b")).toThrow("closing");
  });
});

test("check reads the other package too, and knows the classes its stylesheet defines", () => {
  const root = repo({
    "apps/web/app.css": `${IMPORT} @source "../../packages/ui";`,
    "packages/ui/button.html": '<p class="fade-in mine p-1">',
    "packages/ui/button.css": ".mine { color: red }",
  });
  const { files } = checkProject({ cwd: join(root, "apps/web"), paths: [], ignore: [] });
  expect(files.map(({ file, problems }) => [file, problems.map(({ message }) => message.split(" ")[0])])).toEqual([
    ["../../packages/ui/button.html", ["fade-in"]],
  ]);
});
