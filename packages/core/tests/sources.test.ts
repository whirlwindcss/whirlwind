import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { checkProject } from "../src/cli/check";
import { compile, FRAMEWORK_IMPORT } from "../src/compile";
import { inlineImports } from "../src/imports";
import { sourceFiles } from "../src/source-files";
import { expandBraces, extractSources } from "../src/sources";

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
  return sourceFiles(cwd, css, join(cwd, "src/app.css")).files.map((file) => relative(root, file).replaceAll("\\", "/"));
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
    expect(files.files).toHaveLength(5);
    expect(files.has(join(root, "packages/ui/src/button.tsx"))).toBe(true);
    expect(files.has(join(root, "packages/icons/src/icon.tsx"))).toBe(false);
  });
  test("what a package ships, even in a folder that is normally skipped", () => {
    const files = {
      "apps/web/node_modules/@acme/kit/dist/index.js": "",
      "apps/web/node_modules/@acme/kit/node_modules/dep/a.js": "",
      "apps/web/node_modules/@acme/kit/.cache/a.js": "",
    };
    const shipped = ["apps/web/node_modules/@acme/kit/dist/index.js"];
    expect(found(`${IMPORT} @source "../node_modules/@acme/kit";`, files)).toEqual(shipped);
    expect(found(`${IMPORT} @source "../node_modules/@acme/*";`, files)).toEqual(shipped);
  });
  test("a linked package found by a wildcard, once, even when a link goes in circles", () => {
    const root = repo(REPO);
    const cwd = join(root, "apps/web");
    mkdirSync(join(cwd, "node_modules/@acme"), { recursive: true });
    symlinkSync(join(root, "packages/ui"), join(cwd, "node_modules/@acme/ui"), "junction");
    symlinkSync(join(root, "packages/ui"), join(root, "packages/ui/src/again"), "junction");
    for (const path of ["../node_modules/@acme/*/src/*.tsx", "../node_modules/@acme/*"]) {
      const files = sourceFiles(cwd, `${IMPORT} @source "${path}";`, join(cwd, "src/app.css"));
      expect(files.files.filter((file) => file.endsWith("button.tsx"))).toHaveLength(1);
    }
  });
  test("a linked package is watched where it really is", () => {
    const root = repo(REPO);
    const cwd = join(root, "apps/web");
    mkdirSync(join(cwd, "node_modules/@acme"), { recursive: true });
    symlinkSync(join(root, "packages/ui"), join(cwd, "node_modules/@acme/ui"), "junction");
    const files = sourceFiles(cwd, `${IMPORT} @source "../node_modules/@acme/ui";`, join(cwd, "src/app.css"));
    expect(files.folders.map(({ path }) => path)).toContain(join(root, "packages/ui"));
  });
  test("leaving a folder out leaves out every kind of file", () => {
    const css = '@import "@whirlwindcss/core" source(none); @source "../../../packages/ui/src/*.txt"; @source not "../../../packages/ui";';
    expect(found(css)).toEqual([]);
  });
  test("a folder whose name has brackets, as routes do", () => {
    const files = { "apps/web/app/[slug]/p.tsx": "", "apps/web/app/(shop)/q.tsx": "", "apps/web/app/x/r.tsx": "" };
    const only = '@import "@whirlwindcss/core" source(none);';
    expect(found(`${only} @source "../app/[slug]";`, files)).toEqual(["apps/web/app/[slug]/p.tsx"]);
    expect(found(`${only} @source "../app/[slug]/*.tsx";`, files)).toEqual(["apps/web/app/[slug]/p.tsx"]);
    expect(found('@import "@whirlwindcss/core" source("../app/(shop)");', files)).toEqual(["apps/web/app/(shop)/q.tsx"]);
  });
  test("one file is only that file, and a short pattern does not go deep", () => {
    const root = repo({ ...REPO, "shared.html": "", "deep/er/a.html": "" });
    const cwd = join(root, "apps/web");
    const read = (path: string) =>
      sourceFiles(cwd, `@import "@whirlwindcss/core" source(none); @source "${path}";`, join(cwd, "src/app.css"));
    expect(read("../../../shared.html").folders).toEqual([{ path: root, isDeep: false }]);
    expect(read("../../../*.html").folders).toEqual([{ path: root, isDeep: false }]);
    expect(read("../../../*.html").files).toEqual([join(root, "shared.html")]);
  });
  test("says when a path finds nothing", () => {
    const root = repo(REPO);
    const cwd = join(root, "apps/web");
    const files = sourceFiles(cwd, `${IMPORT} @source "../../packages/ui"; @source "../index.html";`, join(cwd, "src/app.css"));
    expect(files.empty).toEqual(["../../packages/ui"]);
  });
  test("images in an imported stylesheet still move with it", () => {
    const root = repo({ "sub/b.css": '@source "../x";\n.a { background: url("./i.png") }', "app.css": "" });
    expect(inlineImports('@import "./sub/b.css";', join(root, "app.css"))).toBe('@source "x";\n.a { background: url("./sub/i.png") }');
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
  test("a folder with parentheses in its name, and one without quotes", () => {
    expect(compile('@import "@whirlwindcss/core" source("./(app)");').build(["p-1"])).toContain(".p-1 {");
    expect(FRAMEWORK_IMPORT.test('@import "@whirlwindcss/core" source("./(app)");')).toBe(true);
    expect(() => compile('@import "@whirlwindcss/core" source(../src);')).toThrow(
      'source(../src): put the path in quotes, like source("../src")',
    );
  });
  test("a string that mentions it does not hide the next one", () => {
    const { sources } = extractSources('.a { content: "@source" } @source "../ui";');
    expect(sources.include).toEqual(["../ui"]);
  });
  test("a set of letters that makes no sense says where it is", () => {
    expect(() => sourceFiles(".", '@source "../[z-a]*";')).toThrow("@source ../[z-a]*");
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

test("check knows the classes an installed package defines", () => {
  const root = repo({
    "app.css": `${IMPORT} @source "./node_modules/@acme/ui";`,
    "node_modules/@acme/ui/dist/b.html": '<p class="mine">',
    "node_modules/@acme/ui/dist/b.css": ".mine { color: red }",
  });
  expect(checkProject({ cwd: root, paths: [], ignore: [] }).files).toEqual([]);
});
