import { expect, test } from "bun:test";
import { deflateRawSync } from "node:zlib";
import { compile } from "../../../packages/core/src/compile";
import { pack, unpack } from "../src/client/play-link";
import { EXAMPLES } from "../src/play-examples";

const link = (text: string) => deflateRawSync(text).toString("base64url");

test("a link brings back exactly what was packed", async () => {
  const work = { html: '<p class="p-4">“héllo” 🌪️</p>', css: "@theme {}", theme: "dark" };
  expect(await unpack(`#${await pack(work)}`)).toEqual(work);
});

test("anything else is refused, however large it unpacks", async () => {
  for (const hash of ["", "#", "#main", "#%%%", link("{"), link("null"), link('{"html":1}'), link(`"${"x".repeat(3e7)}"`)]) {
    expect(await unpack(hash)).toBeNull();
  }
});

test("every class in the examples is real", () => {
  for (const { name, html, css } of EXAMPLES) {
    const compiler = compile(`@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes all;\n${css}`);
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/));
    const unknown = classes.filter((one) => one !== "group" && compiler.build([one]) === compiler.build([]));
    expect({ name, unknown }).toEqual({ name, unknown: [] });
  }
});
