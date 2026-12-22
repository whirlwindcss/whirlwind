import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BIN = join(import.meta.dir, "../src/cli/index.ts");
const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** A throwaway project with the command watching it. */
async function watched(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "whirlwind-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  const save = (name: string, text: string) => writeFileSync(join(dir, name), text);
  for (const [name, text] of Object.entries(files)) save(name, text);
  const child = Bun.spawn([process.execPath, BIN, "-i", "app.css", "-o", "dist/app.css", "--watch"], {
    cwd: dir,
    stdout: "ignore",
    stderr: "ignore",
  });
  cleanups.push(async () => {
    child.kill();
    await child.exited;
  });
  const css = () => {
    try {
      return readFileSync(join(dir, "dist/app.css"), "utf8");
    } catch {
      return ""; // not written yet
    }
  };
  /** Waits for the stylesheet to look right, and returns it either way. */
  const until = async (ready: (css: string) => boolean) => {
    for (let tries = 0; tries < 100 && !ready(css()); tries++) await Bun.sleep(50);
    return css();
  };
  await until((text) => text.includes(".p-1 "));
  await Bun.sleep(300); // the watcher starts just after the first write
  return { dir, save, until };
}

const START = { "app.css": '@import "@whirlwindcss/core";', "a.html": '<p class="p-1">', "b.html": "<p>" };

describe("cli: --watch", () => {
  test("picks up every file when several are saved at once", async () => {
    const { save, until } = await watched(START);
    save("a.html", '<p class="p-1 p-2">');
    save("b.html", '<p class="p-3">');
    const css = await until((text) => text.includes(".p-2 ") && text.includes(".p-3 "));
    expect(css).toContain(".p-2 ");
    expect(css).toContain(".p-3 ");
  }, 15_000);

  test("drops classes that are no longer used, and leaves dot folders alone", async () => {
    const { dir, save, until } = await watched(START);
    mkdirSync(join(dir, ".hidden"));
    save(".hidden/c.html", '<p class="p-7">');
    save("a.html", '<p class="p-2">');
    const css = await until((text) => text.includes(".p-2 ") && !text.includes(".p-1 "));
    expect(css).toContain(".p-2 ");
    expect(css).not.toContain(".p-1 ");
    expect(css).not.toContain(".p-7 ");
  }, 15_000);

  test("follows a folder outside the project once @source names it", async () => {
    const ui = mkdtempSync(join(tmpdir(), "whirlwind-ui-"));
    cleanups.push(() => rmSync(ui, { recursive: true, force: true, maxRetries: 5 }));
    writeFileSync(join(ui, "button.html"), '<p class="p-21">');
    const { save, until } = await watched(START);
    save("app.css", `@import "@whirlwindcss/core";\n@source "${ui.replaceAll("\\", "/")}";`);
    expect(await until((text) => text.includes(".p-21 "))).toContain(".p-21 ");
    await Bun.sleep(300);
    writeFileSync(join(ui, "button.html"), '<p class="p-22">');
    expect(await until((text) => text.includes(".p-22 "))).toContain(".p-22 ");
  }, 15_000);

  test("follows a linked package", async () => {
    const ui = mkdtempSync(join(tmpdir(), "whirlwind-ui-"));
    cleanups.push(() => rmSync(ui, { recursive: true, force: true, maxRetries: 5 }));
    writeFileSync(join(ui, "button.html"), '<p class="p-21">');
    const { dir, save, until } = await watched(START);
    mkdirSync(join(dir, "node_modules/@acme"), { recursive: true });
    symlinkSync(ui, join(dir, "node_modules/@acme/ui"), "junction");
    save("app.css", '@import "@whirlwindcss/core";\n@source "./node_modules/@acme/ui";');
    expect(await until((text) => text.includes(".p-21 "))).toContain(".p-21 ");
    await Bun.sleep(300);
    writeFileSync(join(ui, "button.html"), '<p class="p-22">');
    expect(await until((text) => text.includes(".p-22 "))).toContain(".p-22 ");
  }, 15_000);

  test("finds a folder that is made after it starts", async () => {
    const root = mkdtempSync(join(tmpdir(), "whirlwind-later-"));
    cleanups.push(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));
    const later = join(root, "packages/later");
    const { until } = await watched({ ...START, "app.css": `@import "@whirlwindcss/core";\n@source "${later.replaceAll("\\", "/")}";` });
    mkdirSync(later, { recursive: true });
    await Bun.sleep(300);
    writeFileSync(join(later, "l.html"), '<p class="p-23">');
    expect(await until((text) => text.includes(".p-23 "))).toContain(".p-23 ");
  }, 15_000);

  test("keeps the last good stylesheet while the input has a mistake", async () => {
    const { save, until } = await watched(START);
    save("app.css", '@import "@whirlwindcss/core";\n@themes nowhere;');
    await Bun.sleep(300);
    expect(await until(() => true)).toContain(".p-1 ");
    save("app.css", '@import "@whirlwindcss/core";\n@themes light;');
    expect(await until((text) => text.includes("color-scheme: light"))).toContain("color-scheme: light");
  }, 15_000);
});
