import { readFile } from "node:fs/promises";
import { join } from "node:path";
import core from "../../../packages/core/package.json";
import { compile } from "../../../packages/core/src/compile";
import { extractCandidates } from "../../../packages/core/src/extract";
import { minify } from "../../../packages/core/src/minify";
import { PRIMARY, SECONDARY } from "./ui";

/** Everything in the portfolio download, as path → text. The CSS is built already, so it opens with a double click. */
export async function templateFiles(): Promise<Map<string, string>> {
  const read = async (name: string) =>
    (await readFile(join(import.meta.dir, "../templates/portfolio", name), "utf8")).replaceAll("\r\n", "\n");
  const [html, css, readme, manifest] = await Promise.all(["index.html", "app.css", "README.md", "package.json"].map(read));
  const project = { ...JSON.parse(manifest), devDependencies: { [core.name]: `^${core.version}` } };
  return new Map([
    ["index.html", html],
    ["app.css", css],
    ["package.json", `${JSON.stringify(project, null, 2)}\n`],
    ["README.md", readme],
    ["dist/app.css", minify(compile(css).build(extractCandidates(html)))],
  ]);
}

/** The copy on this site. Its CSS is found from the top of the site, so the address works without a slash at the end too. */
export const previewPage = (html: string) => html.replace('href="dist/app.css"', 'href="/templates/portfolio/dist/app.css"');

export const templatesBody = `<main id="main" class="mx-auto max-w-6xl px-4 pt-14 pb-24 sm:px-6 sm:pt-24">
  <div class="border-b border-line pb-10"><h1 class="text-4xl font-semibold tracking-tight sm:text-5xl">Templates</h1><p class="mt-3 text-pretty text-muted">Whole pages to start from, made with Whirlwind. All free.</p></div>
  <section aria-labelledby="portfolio" class="grid items-center md:(mt-14,grid-cols-[3fr_2fr])">
    <div class="border-dashed border-line-strong pt-10 md:(border-r,py-10,pr-10) lg:(py-14,pr-14)"><img src="/portfolio.png" alt="The portfolio template, with a name at the top and a list of projects" width="1600" height="1200" class="aspect-4/3 w-full rounded-xl shadow-hairline" /></div>
    <div class="pt-6 md:(py-10,pl-10) lg:pl-14">
      <div class="flex items-baseline justify-between gap-4"><h2 id="portfolio" class="text-2xl font-semibold tracking-tight">Portfolio</h2><p class="text-sm text-muted">Free</p></div>
      <p class="mt-3 text-pretty text-muted">One quiet page for your projects, posts, education and skills. Comes in light and dark.</p>
      <p class="mt-3 text-pretty text-muted">Plain HTML and CSS. Unzip it, open it, and put your own name in.</p>
      <div class="mt-6 flex flex-wrap gap-3"><a href="/templates/portfolio.zip" download class="${PRIMARY}">Download</a><a href="/templates/portfolio/" class="${SECONDARY}">Preview</a></div>
    </div>
  </section>
</main>`;
