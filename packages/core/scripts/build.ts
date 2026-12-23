import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { guideMarkdown } from "../../../apps/site/src/guide-markdown";
import core from "../package.json" with { type: "json" };
import { tailwindMotionCss } from "../src/motion/tailwind-css";

/** Compiles the engine and the Vite plugin to JavaScript, because Node cannot run TypeScript from node_modules. */
const root = join(import.meta.dir, "..");
const dist = join(root, "dist");
await rm(dist, { recursive: true, force: true });

const entrypoints = ["index.ts", "vite.ts"].map((file) => join(root, "src", file));
const command = join(root, "src/cli/index.ts");
const built = await Bun.build({
  entrypoints: [...entrypoints, command],
  root: join(root, "src"),
  outdir: dist,
  target: "node",
  format: "esm",
  splitting: true,
});
if (!built.success) throw new AggregateError(built.logs, "The JavaScript build failed");

// Next.js and others load these with require(), and expect the function itself.
const required = ["postcss", "turbopack"];
await Promise.all(
  required.map(async (name) => {
    const plugin = await Bun.build({ entrypoints: [join(root, `src/${name}.ts`)], target: "node", format: "cjs" });
    if (!plugin.success) throw new AggregateError(plugin.logs, `The ${name} build failed`);
    const code = await plugin.outputs[0].text();
    await writeFile(
      join(dist, `${name}.cjs`),
      `${code}\nmodule.exports = module.exports.default;\nmodule.exports.default = module.exports;\n`,
    );
  }),
);

// The motion classes on their own, for projects that keep Tailwind.
await writeFile(join(dist, "motion.css"), tailwindMotionCss(await readFile(join(root, "src/theme.css"), "utf8")));

// The guides travel with the package, so AI tools and the MCP server read the ones for this version.
const docs = join(root, "docs");
const guides = join(root, "../../apps/site/content");
await rm(docs, { recursive: true, force: true });
await mkdir(docs, { recursive: true });
for (const file of await readdir(guides)) {
  const text = guideMarkdown(await readFile(join(guides, file), "utf8"));
  const linked = text.replace(/\]\(\/docs\/([\w-]+)\/(#[\w-]+)?\)/g, "](./$1.md$2)").replaceAll("](/", `](${core.homepage}/`);
  await writeFile(join(docs, basename(file)), linked);
}

const types = Bun.spawnSync(
  [
    ...[
      "bunx",
      "tsc",
      "--ignoreConfig",
      ...entrypoints,
      ...required.map((name) => join(root, `src/${name}.ts`)),
      join(root, "src", "css-text.d.ts"),
    ],
    ...["--declaration", "--emitDeclarationOnly", "--rewriteRelativeImportExtensions", "--rootDir", join(root, "src"), "--outDir", dist],
    ...["--target", "ES2023", "--module", "Preserve", "--moduleResolution", "bundler", "--strict", "--skipLibCheck", "--types", "bun"],
  ],
  { cwd: root, stdout: "inherit", stderr: "inherit" },
);
if (types.exitCode !== 0) throw new Error("The type declarations failed");

// TypeScript projects that resolve imports the way Node does need the full file name.
for (const name of new Bun.Glob("**/*.d.ts").scanSync(dist)) {
  const file = join(dist, name);
  const text = await readFile(file, "utf8");
  const full = text.replace(/((?:from|import\()\s*")(\.{1,2}(?:\/[^"]*)?)(")/g, (match, before: string, path: string, after: string) => {
    if (path.endsWith(".js")) return match;
    const target = join(dirname(file), path);
    if (existsSync(`${target}.d.ts`)) return `${before}${path}.js${after}`;
    if (existsSync(join(target, "index.d.ts"))) return `${before}${path}/index.js${after}`;
    throw new Error(`${name}: cannot find the types for ${path}`);
  });
  await writeFile(file, full);
}
