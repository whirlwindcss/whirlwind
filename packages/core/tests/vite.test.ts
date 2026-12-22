import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { build, createServer, type InlineConfig } from "vite";
import whirlwind from "../src/vite";

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const START = {
  "index.html": '<link rel="stylesheet" href="/src/app.css"><script type="module" src="/src/main.js"></script><p class="p-1">',
  "src/app.css": '@import "@whirlwindcss/core";',
  "src/main.js": 'document.body.className = "p-2";',
};

/** A throwaway Vite project. */
function project(files: Record<string, string>) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-vite-")));
  cleanups.push(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
  const save = (name: string, text: string) => {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  };
  for (const [name, text] of Object.entries({ ...START, ...files })) save(name, text);
  return { root, save };
}

const settings = (root: string): InlineConfig => ({ root, configFile: false, logLevel: "silent", plugins: [whirlwind()] });

async function built(files: Record<string, string>): Promise<string> {
  const { root } = project(files);
  await build(settings(root));
  const assets = join(root, "dist/assets");
  const sheets = readdirSync(assets).filter((name) => name.endsWith(".css"));
  return sheets.map((name) => readFileSync(join(assets, name), "utf8")).join("\n");
}

async function served(files: Record<string, string> = {}, broken = false) {
  const { root, save } = project(files);
  const server = await createServer({ ...settings(root), server: { port: 0, host: "127.0.0.1" } });
  cleanups.push(() => server.close());
  await server.listen();
  const css = async () => {
    try {
      return (await server.transformRequest("/src/app.css"))?.code ?? "";
    } catch (error) {
      if (broken) return ""; // the test is about recovering from this
      throw error;
    }
  };
  /** Asks again until the stylesheet looks right, and returns it either way. */
  const until = async (text: string) => {
    for (let tries = 0; tries < 60 && !(await css()).includes(text); tries++) await Bun.sleep(50);
    return css();
  };
  await css();
  await Bun.sleep(300); // the watcher needs a moment to see the folder
  return { server, save, css, until };
}

describe("vite build", () => {
  test("holds the classes used in the project and no others", async () => {
    const css = await built({});
    expect(css).toContain(".p-1{");
    expect(css).toContain(".p-2{");
    expect(css).not.toContain(".p-3{");
  }, 20_000);

  test("reads imported files, so themes and @apply work across them", async () => {
    const css = await built({
      "src/app.css": '@import "@whirlwindcss/core";\n@import "./parts/theme.css";\n@import "./parts/card.css" layer(components);',
      "src/parts/theme.css": "@theme { --color-brand: #123456; }",
      "src/parts/card.css": ".card { @apply bg-brand; background-image: url(./dot.svg); }",
      "src/parts/dot.svg": '<svg xmlns="http://www.w3.org/2000/svg"/>',
    });
    expect(css).toContain("#123456");
    expect(css).toContain("background-color:var(--color-brand)");
    expect(css).toContain("data:image/svg+xml");
    expect(css).not.toContain("@apply");
  }, 20_000);

  test("keeps an import it does not own at the top, where browsers read it", async () => {
    const css = await built({ "src/app.css": '@import url("https://example.com/font.css");\n@import "@whirlwindcss/core";' });
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "").trim()).toMatch(/^(@layer [^{;]+;\s*)?@import/);
  }, 20_000);

  test("leaves other stylesheets alone", async () => {
    const css = await built({ "src/app.css": ".plain { color: red; }" });
    expect(css).toContain(".plain{color:red}");
    expect(css).not.toContain(".p-1");
  }, 20_000);

  test("stops with a clear message when @apply names an unknown class", async () => {
    const broken = built({ "src/app.css": '@import "@whirlwindcss/core";\n.a { @apply nonsense-9; }' });
    expect(broken).rejects.toThrow("nonsense-9");
    await broken.catch(() => {});
  }, 20_000);
});

describe("vite build: imports", () => {
  const part = ".a { @apply underline; }";
  for (const [written, expected] of [
    ['"part.css"', "underline"],
    ['url("./part.css")', "underline"],
    ["url(part.css)", "underline"],
    ['"./part.css" screen', "@media screen{.a{"],
    ['"./part.css" layer(components) supports(display: grid) screen', "underline"],
  ]) {
    test(`reads @import ${written}`, async () => {
      const css = await built({ "src/app.css": `@import "@whirlwindcss/core";\n@import ${written};`, "src/part.css": part });
      expect(css).toContain(expected);
      expect(css).not.toContain("@apply");
    }, 20_000);
  }

  test("finds images named without ./ next to the file that uses them", async () => {
    const css = await built({
      "src/app.css": '@import "@whirlwindcss/core";\n@import "./parts/card.css";',
      "src/parts/card.css": ".card { background-image: url(dot.svg); }",
      "src/parts/dot.svg": '<svg xmlns="http://www.w3.org/2000/svg"/>',
    });
    expect(css).toContain("data:image/svg+xml");
  }, 20_000);

  test("does not trip over files that never use Whirlwind", async () => {
    const css = await built({
      "src/app.css": '@import "./b.css";\n.a::after { content: \'@import "./nope.css";\'; }',
      "src/b.css": '@import "./app.css";\n.b { color: red; }',
    });
    expect(css).toContain(".b{color:red}");
  }, 20_000);

  test("compiles a stylesheet that only wants the theme", async () => {
    const css = await built({ "src/app.css": '@import "@whirlwindcss/core/theme";\n.a { color: var(--color-red-500); }' });
    expect(css).toContain("--color-red-500:");
  }, 20_000);
});

describe("vite dev", () => {
  test("adds a class when a file starts using it", async () => {
    const { save, css, until } = await served();
    expect(await css()).not.toContain("p-7");
    save("src/main.js", 'document.body.className = "p-7";');
    expect(await until(".p-7 ")).toContain(".p-7 ");
  }, 20_000);

  test("adds a class from an HTML file and from a new file", async () => {
    const { save, until } = await served();
    save("index.html", START["index.html"].replace("p-1", "p-8"));
    expect(await until(".p-8 ")).toContain(".p-8 ");
    save("src/new.js", 'export default "p-9";');
    expect(await until(".p-9 ")).toContain(".p-9 ");
  }, 20_000);

  test("builds again when an imported stylesheet changes", async () => {
    const { save, until } = await served({
      "src/app.css": '@import "@whirlwindcss/core";\n@import "./part.css";',
      "src/part.css": ".a { color: red; }",
    });
    save("src/part.css", ".a { @apply underline; }");
    expect(await until("text-decoration-line: underline")).toContain("text-decoration-line: underline");
  }, 20_000);

  test("recovers when a missing import is created", async () => {
    const { save, until } = await served({ "src/app.css": '@import "@whirlwindcss/core";\n@import "./part.css";' }, true);
    save("src/part.css", ".a { @apply underline; }");
    expect(await until("text-decoration-line: underline")).toContain("text-decoration-line: underline");
  }, 20_000);

  test("sends the new CSS to the page when an HTML partial changes", async () => {
    const { server, save, until } = await served({ "src/partial.html": "<p>" });
    const sent: string[] = [];
    const send = server.environments.client.hot.send.bind(server.environments.client.hot);
    server.environments.client.hot.send = ((payload: { type: string }) => {
      sent.push(payload.type);
      send(payload as never);
    }) as never;
    save("src/partial.html", '<p class="p-11">');
    expect(await until(".p-11 ")).toContain(".p-11 ");
    expect(sent).toContain("update");
  }, 20_000);

  test("follows a neighboring package named with @source", async () => {
    const ui = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-ui-")));
    cleanups.push(() => rmSync(ui, { recursive: true, force: true, maxRetries: 5 }));
    writeFileSync(join(ui, "button.js"), 'export default "p-21";');
    const { css, until } = await served({ "src/app.css": `@import "@whirlwindcss/core";\n@source "${ui.replaceAll("\\", "/")}";` });
    expect(await css()).toContain(".p-21 ");
    writeFileSync(join(ui, "button.js"), 'export default "p-22";');
    expect(await until(".p-22 ")).toContain(".p-22 ");
  }, 20_000);

  test("follows a linked package named by its place in node_modules", async () => {
    const ui = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-ui-")));
    cleanups.push(() => rmSync(ui, { recursive: true, force: true, maxRetries: 5 }));
    writeFileSync(join(ui, "button.js"), 'export default "p-21";');
    const { server, save, until } = await served();
    mkdirSync(join(server.config.root, "node_modules/@acme"), { recursive: true });
    symlinkSync(ui, join(server.config.root, "node_modules/@acme/ui"), "junction");
    save("src/app.css", '@import "@whirlwindcss/core";\n@source "../node_modules/@acme/*";');
    expect(await until(".p-21 ")).toContain(".p-21 ");
    await Bun.sleep(300); // Vite starts watching the folder just after it is named
    writeFileSync(join(ui, "button.js"), 'export default "p-22";');
    expect(await until(".p-22 ")).toContain(".p-22 ");
  }, 20_000);

  test("ignores files the scan never reads", async () => {
    const { server, save } = await served({ "build/gen.js": "", ".cache/a.js": "" });
    const module = [...(server.moduleGraph.getModulesByFile(join(server.config.root, "src/app.css").replaceAll("\\", "/")) ?? [])][0];
    const built = module.transformResult;
    save("build/gen.js", 'x = "p-16"');
    save(".cache/a.js", 'x = "p-17"');
    await Bun.sleep(400);
    expect(module.transformResult).toBe(built);
  }, 20_000);
});
