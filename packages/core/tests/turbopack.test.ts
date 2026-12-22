import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import whirlwind, { type LoaderContext } from "../src/turbopack";

test("the Turbopack loader builds our stylesheet, and leaves others alone", () => {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "whirlwind-turbopack-")));
  try {
    mkdirSync(join(root, "app"));
    writeFileSync(join(root, "app/page.tsx"), '<p className="p-7" />');
    const seen = { files: [] as string[], folders: [] as string[], warnings: [] as string[] };
    const context: LoaderContext = {
      resourcePath: join(root, "app/globals.css"),
      getOptions: () => ({ base: root }),
      addDependency: (file) => seen.files.push(file),
      addContextDependency: (folder) => seen.folders.push(folder),
      emitWarning: ({ message }) => seen.warnings.push(message),
    };
    expect(whirlwind.call(context, '@import "@whirlwindcss/core";')).toContain(".p-7 {");
    expect(seen).toEqual({ files: [join(root, "app/page.tsx")], folders: [root], warnings: [] });
    expect(whirlwind.call(context, ".a { color: red }")).toBe(".a { color: red }");
    whirlwind.call(context, ".a { @apply p-1; }");
    expect(seen.warnings[0]).toContain("@apply");
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
});
