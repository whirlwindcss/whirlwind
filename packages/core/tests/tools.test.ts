import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { agentGuide, withGuide } from "../src/cli/agents";
import { checkProject } from "../src/cli/check";
import { type Page, searchPages } from "../src/cli/docs";
import guide from "../src/cli/guide.md" with { type: "text" };
import { answer, answerLine, tools } from "../src/cli/mcp";
import { compile } from "../src/compile";
import { scan } from "../src/scan";
import { sourceFiles } from "../src/source-files";

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
});

function project(files: Record<string, string>): string {
  const folder = mkdtempSync(join(tmpdir(), "whirlwind-tools-"));
  folders.push(folder);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  }
  return folder;
}

const PAGES: Page[] = [
  { name: "easing", title: "Easing", about: "Curves.", text: "# Easing\n\nCurves.\n\n## Pick one\n\nUse ease-out-quint for entrances." },
  { name: "themes", title: "Themes", about: "Colors.", text: "# Themes\n\nColors.\n\n## Switch theme\n\nSet data-theme on the page." },
];

describe("whirlwind check", () => {
  const check = (files: Record<string, string>, options = {}) => checkProject({ cwd: project(files), paths: [], ignore: [], ...options });

  test("finds the stylesheet, and knows classes from every stylesheet", () => {
    const { stylesheet, count, files } = check({
      "src/app.css": '@import "@whirlwindcss/core";\n@import "./more.css";',
      "src/more.css": ".hero { color: red }\n@utility mine { color: red }",
      "a.html": '<p class="hero mine nope">',
      "b.html": '<p class="p-1">',
      "README.md": '<p class="nope">',
      "node_modules/x/a.html": '<p class="nope">',
    });
    expect({ stylesheet, count }).toEqual({ stylesheet: "src/app.css", count: 2 });
    expect(files.map(({ file, problems }) => [file, problems.map((problem) => problem.message)])).toEqual([
      ["a.html", ["nope is not a class."]],
    ]);
  });
  test("checks only the paths given, and says when one is wrong", () => {
    const files = { "a/a.html": '<p class="nope">', "b/b.html": '<p class="nope">' };
    expect(check(files, { paths: ["a"] }).files.map(({ file }) => file)).toEqual(["a/a.html"]);
    expect(() => check(files, { paths: ["c"] })).toThrow("Nothing to check at c");
  });
  test("skips the names it is told to", () => {
    expect(check({ "a.html": '<p class="swiper-slide lucide">' }, { ignore: ["swiper-*", "lucide"] }).files).toEqual([]);
  });
  test("asks which stylesheet when there are several", () => {
    const sheet = '@import "@whirlwindcss/core";';
    expect(() => check({ "a.css": sheet, "b.css": sheet })).toThrow("Pick one with -i: a.css, b.css");
  });
});

describe("whirlwind agents", () => {
  test("a build never reads the notes, or every class they explain would end up in the CSS", () => {
    const folder = project({ "AGENTS.md": "btn-primary", "docs/CLAUDE.md": "btn-danger", "a.html": '<p class="p-1">' });
    const { candidates, files } = scan(sourceFiles(folder).list());
    expect(files).toHaveLength(1);
    expect(candidates.has("btn-primary")).toBe(false);
    expect(sourceFiles(folder).has(join(folder, "AGENTS.md"))).toBe(false);
  });
  test("every class the guide names is real", () => {
    const compiler = compile('@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;');
    const wrong = ["animate-in", "fade-in", "slide-in-from-*", "text-muted-foreground", "bg-background"];
    const words = [...guide.replace(/```[\s\S]*?```/g, "").matchAll(/`([^`]+)`/g)].flatMap((match) => match[1].split(" "));
    const names = words.filter((word) =>
      /^(enter|exit|btn|badge|spring|ease|stagger|bg|text|hover|morph|cycle|press|transition)\b/.test(word),
    );
    expect(names.length).toBeGreaterThan(30);
    const skipped = (name: string) => wrong.includes(name) || /[*$]/.test(name) || name === "transition-all";
    expect(names.filter((name) => !skipped(name) && !compiler.knows(name))).toEqual([]);
    expect(wrong.filter((name) => compiler.knows(name))).toEqual([]);
  });
  test("lists the docs with where to find them", () => {
    expect(agentGuide(PAGES, "docs")).toContain("- `docs/easing.md` Easing. Curves.");
  });
  test("adds itself once and leaves everything else alone", () => {
    const first = withGuide("# Mine\n\nKeep this.\n", "one");
    expect(first).toBe("# Mine\n\nKeep this.\n\n<!-- whirlwind:start -->\none\n<!-- whirlwind:end -->\n");
    const second = withGuide(`${first}\nAnd this.\n`, "two");
    expect(second).toContain("Keep this.\n\n<!-- whirlwind:start -->\ntwo\n<!-- whirlwind:end -->\n\nAnd this.\n");
    expect(second).not.toContain("one");
    expect(withGuide(second, "two")).toBe(second);
    expect(() => withGuide("<!-- whirlwind:start -->\nhalf", "x")).toThrow("needs");
    // Mentioned in a sentence, the markers are not ours.
    const prose = "Keep `<!-- whirlwind:start -->`\nimportant\nand `<!-- whirlwind:end -->`.\n";
    expect(withGuide(prose, "x")).toStartWith(prose);
    const windows = withGuide("# Mine\r\n", "one\ntwo");
    expect(windows.replaceAll("\r\n", "")).not.toContain("\n");
    expect(withGuide(windows, "one\ntwo")).toBe(windows);
  });
  test("the skill says the same as the guide", () => {
    const skill = readFileSync(join(import.meta.dir, "../../../skills/whirlwind/SKILL.md"), "utf8").replaceAll("\r\n", "\n");
    expect(skill).toStartWith("---\nname: whirlwind\ndescription: ");
    expect(skill).toContain(guide.replaceAll("\r\n", "\n").trim());
  });
});

describe("whirlwind mcp", () => {
  const compiler = compile('@import "@whirlwindcss/core";\n@themes light, dark;');
  const available = tools({ pages: PAGES, project: () => ({ compiler, isOwn: () => false }) });
  const call = (name: string, args: Record<string, unknown>) =>
    answer({ id: 1, method: "tools/call", params: { name, arguments: args } }, available);
  const text = (name: string, args: Record<string, unknown>) => {
    const result = call(name, args)?.result as { content: [{ text: string }] } | undefined;
    return result?.content[0].text ?? "";
  };

  test("says hello in the version asked for, or its newest", () => {
    const version = (protocolVersion: string) => answer({ id: 1, method: "initialize", params: { protocolVersion } }, available)?.result;
    expect(version("2025-03-26")).toMatchObject({ protocolVersion: "2025-03-26" });
    expect(version("1999-01-01")).toMatchObject({ protocolVersion: "2025-11-25" });
    expect(answer({ method: "notifications/initialized" }, available)).toBeNull();
  });
  test("each tool does its job", () => {
    expect(text("search_docs", { query: "switch the theme" })).toStartWith("From the page themes\n\n## Switch theme");
    expect(text("read_doc", { page: "easing" })).toStartWith("# Easing");
    expect(text("check_code", { code: '<p class="fade-in">' })).toBe("1:11 error fade-in is not a class. Use enter-fade.");
    expect(text("check_code", { code: '<p class="p-1">' })).toBe("No problems found.");
    expect(text("show_css", { classes: "p-1 nope" })).toMatch(/^These are not classes: nope\n\n@layer utilities \{\s*\.p-1 \{/);
    expect(text("show_css", { classes: "p-1" })).not.toContain("@layer base");
  });
  test("a wrong request gets an answer it can act on", () => {
    expect(call("read_doc", { page: "nope" })?.result).toMatchObject({ isError: true });
    expect(call("toString", {})?.error?.message).toBe("Unknown tool toString");
    expect(call("read_doc", {})?.error?.message).toBe("read_doc needs page, as text");
    expect(answer({ id: 1, method: "nope" }, available)?.error?.code).toBe(-32601);
  });
  test("odd messages keep their id, and a reply gets no reply", () => {
    expect(answerLine('{"id":2,"method":"tools/call","params":null}', available)).toMatchObject({ id: 2, error: { code: -32602 } });
    expect(answerLine('{"id":3,"method":"tools/call","params":{"name":{"toString":1}}}', available)).toMatchObject({ id: 3 });
    expect(answerLine('{"id":6,"result":{}}', available)).toBeNull();
    expect(answerLine("null", available)?.error?.code).toBe(-32600);
    expect(answerLine("{", available)?.error?.code).toBe(-32700);
  });
  test("search finds nothing for nothing", () => expect(searchPages(PAGES, "zebra")).toEqual([]));
});
