/**
 * Runs the built package in Node, the way Vite users do. Build it first:
 *   bun run build && node tests/vite-node.mjs
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { build, createServer } from "vite";
import { compile } from "../dist/index.js";
import whirlwind from "../dist/vite.js";

const root = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-node-")));
const save = (name, text) => writeFileSync(join(root, name), text);
const settings = { root, configFile: false, logLevel: "error", plugins: [whirlwind()] };
let server;
try {
  assert.match(compile('@import "@whirlwindcss/core";').build(["flex"]), /\.flex \{/);

  mkdirSync(join(root, "src"));
  save("index.html", '<link rel="stylesheet" href="/src/app.css"><script type="module" src="/src/main.js"></script>');
  save("src/app.css", '@import "@whirlwindcss/core";');
  save("src/main.js", 'document.body.className = "p-1";');
  await build(settings);
  const assets = join(root, "dist/assets");
  const sheet = readdirSync(assets).find((name) => name.endsWith(".css"));
  assert.match(readFileSync(join(assets, sheet), "utf8"), /\.p-1\{/);

  // Every environment, and every copy of the stylesheet in it, hears about a new class.
  server = await createServer({ ...settings, environments: { rsc: { consumer: "server" } }, server: { port: 0 } });
  await server.listen();
  const copies = [
    ["client", "/src/app.css"],
    ["client", "/src/app.css?inline"],
    ["rsc", "/src/app.css?inline"],
  ];
  const read = async ([name, url]) => (await server.environments[name].transformRequest(url))?.code ?? "";
  for (const copy of copies) await read(copy);
  await sleep(500); // the watcher needs a moment to see the folder
  for (const name of ["p-101", "p-102", "p-103"]) {
    save("src/main.js", `document.body.className = "${name}";`);
    await read(copies[1]); // one copy is built again before the change is noticed
    for (const copy of copies) {
      for (let tries = 0; tries < 60 && !(await read(copy)).includes(name); tries++) await sleep(50);
      assert.ok((await read(copy)).includes(name), `${copy.join(" ")} is missing ${name}`);
    }
  }
  process.stdout.write(`Works in Node ${process.version}\n`);
} finally {
  await server?.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
