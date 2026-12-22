/**
 * Runs the built package in Node, the way Vite users do. Build it first:
 *   bun run build && node tests/vite-node.mjs
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { build, createServer } from "vite";
import { compile } from "../dist/index.js";
import whirlwind from "../dist/vite.js";

const root = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-node-")));
const save = (name, text) => writeFileSync(join(root, name), text);
const settings = { root, configFile: false, logLevel: "error", plugins: [whirlwind()] };
let server;
let watcher;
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
  // Next.js loads the PostCSS plugin with require().
  const plugin = createRequire(import.meta.url)("../dist/postcss.cjs");
  const styled = await postcss([plugin({ base: root })]).process('@import "@whirlwindcss/core";', { from: join(root, "src/app.css") });
  assert.match(styled.css, /\.p-103 \{/);
  assert.equal(typeof createRequire(import.meta.url)("../dist/turbopack.cjs"), "function");

  // The command is JavaScript too, so it needs no Bun.
  save("index.html", '<p class="p-1 fade-in">');
  const cli = fileURLToPath(new URL("../dist/cli/index.js", import.meta.url));
  const command = (...args) =>
    spawnSync(process.execPath, [cli, ...args], {
      cwd: root,
      encoding: "utf8",
    });
  assert.match(command("-i", "src/app.css").stdout, /\.p-1 \{/);
  const checked = command("check", "index.html");
  assert.equal(checked.status, 1);
  assert.match(checked.stdout, /fade-in is not a class\. Use enter-fade\./);
  assert.match(command("agents").stdout, /Created AGENTS\.md/);
  // Node watches folders its own way on Linux, so try an edit, a new folder and a new file.
  watcher = spawn(process.execPath, [cli, "-i", "src/app.css", "-o", "dist/watched.css", "--watch"], { cwd: root });
  const watched = async (name) => {
    for (let tries = 0; tries < 100; tries++) {
      await sleep(50);
      const file = join(root, "dist/watched.css");
      if (existsSync(file) && readFileSync(file, "utf8").includes(name)) return;
    }
    assert.fail(`--watch missed ${name}`);
  };
  await watched(".p-1 ");
  await sleep(500);
  save("index.html", '<p class="p-201">');
  await watched(".p-201 ");
  mkdirSync(join(root, "src/new"));
  await sleep(200);
  save("src/new/page.html", '<p class="p-202">');
  await watched(".p-202 ");
  process.stdout.write(`Works in Node ${process.version}\n`);
} finally {
  watcher?.kill();
  await server?.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
