import { watch } from "node:fs";
import { join } from "node:path";

/** Serves dist/ and rebuilds on change. Reload the page to see it. */
const root = import.meta.dir;
const out = join(root, "dist");
const port = Number(process.env.PORT ?? 4321);

const rebuild = () => Bun.spawnSync([process.execPath, join(root, "build.ts")], { stdio: ["ignore", "inherit", "inherit"] });
rebuild();

let timer: Timer | undefined;
for (const dir of ["src", "content", "public", "templates"]) {
  watch(join(root, dir), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 50);
  });
}

const server = Bun.serve({
  port,
  hostname: "localhost",
  async fetch(request) {
    // URL parsing resolves `..`, so a path can't climb out of dist.
    const { pathname } = new URL(request.url);
    const file = Bun.file(join(out, pathname.endsWith("/") ? `${pathname}index.html` : pathname));
    if (await file.exists()) return new Response(file);
    return new Response(Bun.file(join(out, "404.html")), { status: 404 });
  },
});
console.log(`http://localhost:${server.port}`);
