import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { compile } from "../../../packages/core/src/compile";
import { extractCandidates } from "../../../packages/core/src/extract";
import { lint } from "../../../packages/core/src/lint/index";
import { unpack } from "../src/client/play-link";
import { GALLERY, galleryBody, galleryMarkdown } from "../src/gallery";

const FOLDER = join(import.meta.dir, "../examples");
const pieces = GALLERY.flatMap((group) => group.pieces);
const sources = await Promise.all(pieces.map(async ({ slug }) => ({ slug, html: await Bun.file(join(FOLDER, `${slug}.html`)).text() })));

test("every file is on the page, once", async () => {
  expect((await readdir(FOLDER)).toSorted()).toEqual(pieces.map(({ slug }) => `${slug}.html`).toSorted());
});

test("each example passes our own check with nothing but the setup the page asks for", () => {
  const compiler = compile('@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;');
  const empty = compiler.build([]);
  for (const { slug, html } of sources) {
    expect({ slug, problems: lint(html, compiler, () => false) }).toEqual({ slug, problems: [] });
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/));
    const unknown = classes.filter((name) => !["group", "peer"].includes(name) && compiler.build(extractCandidates(`"${name}"`)) === empty);
    expect({ slug, unknown }).toEqual({ slug, unknown: [] });
  }
});

test("each playground link opens the same code", async () => {
  const hashes = [...(await galleryBody()).matchAll(/href="\/play\/(#[^"]+)"/g)].map((match) => match[1]);
  const opened = await Promise.all(hashes.map(unpack));
  expect(opened.map((work) => work?.html)).toEqual(sources.map(({ html }) => html.replaceAll("\r\n", "\n")));
});

test("the plain text version has them all", async () => {
  expect((await galleryMarkdown()).match(/^## /gm)).toHaveLength(pieces.length);
});
