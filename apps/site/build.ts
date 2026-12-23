import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { compile } from "../../packages/core/src/compile";
import { minify } from "../../packages/core/src/minify";
import { GUIDES } from "./src/config";
import { type Contributor, loadContributors } from "./src/contributors";
import { classesOverview, docLayout, referenceContent } from "./src/docs";
import { GALLERY, galleryBody, galleryMarkdown } from "./src/gallery";
import { guideMarkdown } from "./src/guide-markdown";
import { sectionOf } from "./src/header";
import { homeBody } from "./src/home";
import { docUrl, page } from "./src/html";
import { llmsFiles } from "./src/llms";
import { themesBody } from "./src/make-theme";
import { renderDoc } from "./src/markdown";
import { playBody } from "./src/play";
import { buildReference } from "./src/reference";
import { previewPage, templateFiles, templatesBody } from "./src/templates";
import { widgets } from "./src/widgets";
import { zip } from "./src/zip";

const root = import.meta.dir;
const out = join(root, "dist");
/** Classes styled by hand in app.css or used only as hooks. */
const OWN_CLASSES = new Set([
  "group/compare",
  "prose",
  "table-scroll",
  "shiki",
  "line",
  "group",
  "group/theme",
  "group/menu",
  "group/goodies",
  "peer",
  "whirlwind",
]);

type SearchEntry = { t: string; u: string; k: string };

const unescapeHtml = (text: string) =>
  text.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

/** Classes in use, with the ones the motion demo swaps in later. */
function classesIn(html: string): string[] {
  return [...html.matchAll(/\s(?:class|data-motion)="([^"]*)"/g)].flatMap((match) => unescapeHtml(match[1]).split(/\s+/)).filter(Boolean);
}

/** Every page as path → HTML, each guide as Markdown, and the search index. */
async function renderPages(
  people: Contributor[],
): Promise<{ pages: Map<string, string>; guides: Map<string, string>; search: SearchEntry[] }> {
  const pages = new Map<string, string>();
  const guides = new Map<string, string>();
  const search: SearchEntry[] = [];

  pages.set(
    "index.html",
    page({
      title: "Whirlwind CSS · The CSS framework with motion built in",
      description: "Entrances, exits, springs and themes as classes, beside every Tailwind v4 class you already know.",
      body: homeBody(people),
    }),
  );

  pages.set(
    "play/index.html",
    page({
      title: "Playground · Whirlwind CSS",
      description: "Try Whirlwind CSS in your browser. Write HTML, see it styled as you type, and share it with a link.",
      body: playBody,
      footer: false,
      section: "play",
      script: "/play.js",
    }),
  );
  search.push({ t: "Playground", u: "/play/", k: "Page" });

  pages.set(
    "themes/index.html",
    page({
      title: "Make a theme · Whirlwind CSS",
      description: "Pick a color and get a light and a dark theme that go together, with text that is easy to read.",
      body: themesBody,
      section: "themes",
      script: "/themes.js",
    }),
  );
  search.push({ t: "Make a theme", u: "/themes/", k: "Page" });

  pages.set(
    "examples/index.html",
    page({
      title: "Examples · Whirlwind CSS",
      description: "Pricing, sign in, settings, a cart and more. Copy them, or open them in the playground.",
      body: await galleryBody(),
      section: "examples",
    }),
  );
  guides.set("examples.md", await galleryMarkdown());
  search.push({ t: "Templates", u: "/templates/", k: "Page" });
  search.push({ t: "Examples", u: "/examples/", k: "Page" });
  for (const { slug, title } of GALLERY.flatMap((group) => group.pieces)) search.push({ t: title, u: `/examples/#${slug}`, k: "Example" });

  pages.set(
    "templates/index.html",
    page({
      title: "Templates · Whirlwind CSS",
      description: "Whole pages to start from, made with Whirlwind CSS. Start with a portfolio, free to download.",
      body: templatesBody,
      section: "templates",
    }),
  );

  for (const { slug } of GUIDES.flatMap((group) => group.items)) {
    const source = await readFile(join(root, "content", `${slug}.md`), "utf8");
    const doc = renderDoc(source, widgets());
    const body = docLayout(slug, { ...doc, content: `<div class="prose">${doc.html}</div>`, markdown: true });
    guides.set(`docs/${slug}.md`, guideMarkdown(source));
    pages.set(
      `docs/${slug}/index.html`,
      page({ title: `${doc.title} · Whirlwind CSS`, description: doc.description, body, section: sectionOf(slug) }),
    );
    search.push({ t: doc.title, u: docUrl(slug), k: "Guide" });
    for (const h of doc.headings) search.push({ t: unescapeHtml(h.text), u: `${docUrl(slug)}#${h.id}`, k: doc.title });
  }

  const reference = buildReference();
  const overview = {
    title: "Classes",
    description: "Pick a family to see its classes and the CSS each one writes, or search for a class by name.",
  };
  pages.set(
    "docs/classes/index.html",
    page({
      title: `${overview.title} · Whirlwind CSS`,
      description: overview.description,
      body: docLayout("classes", { ...overview, headings: [], content: classesOverview(reference) }),
      section: "classes",
    }),
  );
  search.push({ t: overview.title, u: docUrl("classes"), k: "Reference" });

  for (const ref of reference) {
    const slug = `classes/${ref.slug}`;
    const { content, headings } = referenceContent(ref);
    const body = docLayout(slug, { title: ref.title, description: ref.intro, headings, content });
    pages.set(`docs/${slug}/index.html`, page({ title: `${ref.title} · Whirlwind CSS`, description: ref.intro, body, section: "classes" }));
    search.push({ t: ref.title, u: docUrl(slug), k: "Reference" });
    const rows = [...ref.valued.flatMap((group) => group.rows), ...ref.fixed];
    for (const row of rows) search.push({ t: row.name, u: `${docUrl(slug)}#${encodeURIComponent(row.name)}`, k: "Class" });
  }

  pages.set(
    "404.html",
    page({
      title: "Page not found · Whirlwind CSS",
      description: "This page does not exist.",
      body: `<main id="main" class="mx-auto min-h-[60vh] max-w-6xl px-4 py-28 sm:px-6"><h1 class="text-4xl font-medium tracking-tight">Page not found</h1><p class="mt-4 text-muted">It may have moved. Try <a href="/docs/installation/" class="text-link underline">the docs</a>.</p></main>`,
    }),
  );
  return { pages, guides, search };
}

const STYLESHEET = '<link rel="stylesheet" href="/site.css" />';
type Styles = { css: string; home: string };

/**
 * Compiles the classes the pages use, and fails on any the engine does not know.
 * The homepage gets its own few inside the HTML. A stylesheet that arrives after
 * the browser's first style pass leaves its entrance nothing to start from.
 */
async function buildCss(pages: Map<string, string>): Promise<Styles> {
  const compiler = compile(await readFile(join(root, "src/app.css"), "utf8"));
  const classes = new Set([...pages.values()].flatMap(classesIn));
  const empty = compiler.build([]);
  const unknown = [...classes].filter((name) => !OWN_CLASSES.has(name) && compiler.build([name]) === empty);
  if (unknown.length) throw new Error(`Unknown classes: ${unknown.map((name) => compiler.check(name)[0] ?? name).join("; ")}`);
  const home = pages.get("index.html") ?? "";
  if (!home.includes(STYLESHEET)) throw new Error("The homepage has no stylesheet link to replace");
  const inline = `<style>${minify(compiler.build(classesIn(home)))}</style>`;
  return { css: minify(compiler.build(classes)), home: home.replace(STYLESHEET, () => inline) };
}

/** The template as a page to look at and as a zip to download. */
async function buildTemplate(): Promise<Map<string, string | Buffer>> {
  const files = await templateFiles();
  const folder = "portfolio";
  const packed = zip(new Map([...files].map(([path, text]) => [`${folder}/${path}`, text])));
  return new Map<string, string | Buffer>([
    [`templates/${folder}/index.html`, previewPage(files.get("index.html") ?? "")],
    [`templates/${folder}/dist/app.css`, files.get("dist/app.css") ?? ""],
    [`templates/${folder}.zip`, packed],
  ]);
}

/** Every id is unique, and every internal link and #fragment leads somewhere. */
function checkLinks(pages: Map<string, string>, files: ReadonlyMap<string, unknown>): void {
  for (const [path, html] of pages) {
    const seen = [...html.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]);
    const repeated = seen.filter((id, i) => seen.indexOf(id) !== i);
    if (repeated.length) throw new Error(`Repeated ids in ${path}: ${repeated.join(", ")}`);
  }
  const ids = new Map(
    [...pages].map(([path, html]) => [path, new Set([...html.matchAll(/\sid="([^"]*)"/g)].map((m) => unescapeHtml(m[1])))]),
  );
  const broken: string[] = [];
  for (const [from, html] of pages) {
    for (const [, href] of html.matchAll(/\shref="([/#][^"]*)"/g)) {
      const [path, hash] = href.split("#");
      const target = path ? `${path.slice(1)}${path.endsWith("/") ? "index.html" : ""}` : from;
      // What follows # in a playground link is the work itself.
      if (/\.(css|svg|woff2)$/.test(target) || path === "/play/" || files.has(target)) continue;
      if (!ids.has(target) || (hash && !ids.get(target)!.has(decodeURIComponent(hash)))) broken.push(`${from} → ${href}`);
    }
  }
  if (broken.length) throw new Error(`Broken links:\n${broken.join("\n")}`);
}

async function copyFonts(): Promise<void> {
  const fonts = {
    "inter.woff2": "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    "plex-mono.woff2": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
    "plex-mono-medium.woff2": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
  };
  await mkdir(join(out, "fonts"), { recursive: true });
  for (const [name, source] of Object.entries(fonts)) await cp(join(root, "node_modules", source), join(out, "fonts", name));
}

async function bundle(file: string): Promise<string> {
  const { success, logs, outputs } = await Bun.build({ entrypoints: [join(root, "src/client", file)], minify: true, target: "browser" });
  if (!success) throw new AggregateError(logs, `${file} failed to build`);
  return outputs[0].text();
}

async function build(): Promise<void> {
  const started = performance.now();
  const { people, files } = await loadContributors();
  const { pages, guides, search } = await renderPages(people);
  const template = await buildTemplate();
  checkLinks(pages, template);
  const { css, home } = await buildCss(pages);
  const scripts = { "site.js": await bundle("site.ts"), "play.js": await bundle("play.ts"), "themes.js": await bundle("make-theme.ts") };

  await rm(out, { recursive: true, force: true });
  for (const [path, text] of new Map([...pages, ...guides, ...llmsFiles(guides), ["index.html", home], ...template])) {
    await mkdir(dirname(join(out, path)), { recursive: true });
    await writeFile(join(out, path), text);
  }
  await writeFile(join(out, "site.css"), css);
  for (const [name, text] of Object.entries(scripts)) await writeFile(join(out, name), text);
  await writeFile(join(out, "search.json"), JSON.stringify(search));
  await writeFile(join(out, "contributors.json"), JSON.stringify(people));
  await mkdir(join(out, "contributors"), { recursive: true });
  for (const [path, bytes] of files) await writeFile(join(out, path), bytes);
  for (const file of await readdir(join(root, "public"))) await cp(join(root, "public", file), join(out, file));
  await copyFonts();
  console.log(
    `${pages.size} pages, ${(css.length / 1024).toFixed(1)} kB CSS, ${search.length} search entries, ${(performance.now() - started).toFixed(0)} ms`,
  );
}

await build();
