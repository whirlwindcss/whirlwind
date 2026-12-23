import { expect, test } from "bun:test";
import { crc32, inflateRawSync } from "node:zlib";
import core from "../../../packages/core/package.json";
import { compile } from "../../../packages/core/src/compile";
import { lint } from "../../../packages/core/src/lint/index";
import { page } from "../src/html";
import { previewPage, templateFiles, templatesBody } from "../src/templates";
import { zip } from "../src/zip";

/** Reads a zip the way an unzip program does, from the list at its end. */
function unzip(bytes: Buffer): Map<string, string> {
  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  const files = new Map<string, string>();
  let at = bytes.readUInt32LE(end + 16);
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
    expect(bytes.readUInt32LE(at)).toBe(0x02014b50);
    const nameLength = bytes.readUInt16LE(at + 28);
    const name = bytes.toString("utf8", at + 46, at + 46 + nameLength);
    const local = bytes.readUInt32LE(at + 42);
    expect(bytes.readUInt32LE(local)).toBe(0x04034b50);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const text = inflateRawSync(bytes.subarray(start, start + bytes.readUInt32LE(at + 20)));
    expect([name, crc32(text), text.length]).toEqual([name, bytes.readUInt32LE(at + 16), bytes.readUInt32LE(at + 24)]);
    files.set(name, text.toString("utf8"));
    at += 46 + nameLength;
  }
  expect(at).toBe(end);
  return files;
}

const files = await templateFiles();

test("a zip gives back what went in", () => {
  const input = new Map([
    ["a/one.txt", "Hello → there"],
    ["a/b/empty.txt", ""],
  ]);
  expect(unzip(zip(input))).toEqual(input);
});

test("the download has everything needed to open it and to change it", () => {
  expect([...files.keys()].toSorted()).toEqual(["README.md", "app.css", "dist/app.css", "index.html", "package.json"]);
  expect(files.get("index.html")).toContain('href="dist/app.css"');
  expect(JSON.parse(files.get("package.json") ?? "").devDependencies).toEqual({ [core.name]: `^${core.version}` });
});

test("the template passes our own check, and its CSS has every class", () => {
  const compiler = compile(files.get("app.css") ?? "");
  const empty = compiler.build([]);
  const html = files.get("index.html") ?? "";
  expect(lint(html, compiler, () => false)).toEqual([]);
  const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/));
  expect(classes.filter((name) => name !== "group" && compiler.build([name]) === empty)).toEqual([]);
  expect(files.get("dist/app.css")).toContain(".enter-rise");
});

test("the page offers a preview and a download", () => {
  expect(templatesBody).toContain('href="/templates/portfolio/"');
  expect(templatesBody).toMatch(/<a href="\/templates\/portfolio\.zip" download/);
});

test("the preview finds its CSS with or without a slash at the end of the address", () => {
  const live = previewPage(files.get("index.html") ?? "");
  expect(live).toContain('href="/templates/portfolio/dist/app.css"');
  expect(live).not.toContain('href="dist/app.css"');
});

test("the preview keeps its theme apart from the one picked for this site", () => {
  const keys = (html: string) => new Set([...html.matchAll(/localStorage\.[gs]etItem\("([^"]+)"/g)].map((match) => match[1]));
  const site = keys(page({ title: "T", description: "D", body: "" }));
  const template = keys(files.get("index.html") ?? "");
  expect([site.size, template.size]).toEqual([1, 1]);
  expect(template).not.toEqual(site);
});

test("the footer links to the templates", () => {
  const html = page({ title: "T", description: "D", body: "" });
  expect(html.slice(html.indexOf("<footer"))).toContain('href="/templates/"');
});
