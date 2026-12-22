import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pack } from "./client/play-link";
import { highlight } from "./markdown";
import { codePanel, copyIcon, esc, SECONDARY } from "./ui";

type Piece = { slug: string; title: string; text: string };

/** Whole pieces of a page. Each slug is a file in examples. */
export const GALLERY: { title: string; pieces: Piece[] }[] = [
  {
    title: "Websites",
    pieces: [
      { slug: "hero", title: "Top of a page", text: "A headline and two buttons that arrive one after the other." },
      { slug: "pricing", title: "Pricing", text: "Two plans side by side, with one that stands out." },
      { slug: "questions", title: "Questions", text: "Answers that open smoothly, one at a time." },
    ],
  },
  {
    title: "Shops",
    pieces: [
      { slug: "product", title: "Product card", text: "It lifts on hover and never slips away from the pointer." },
      { slug: "cart", title: "Cart", text: "A panel that slides in from the side, with the total at the bottom." },
    ],
  },
  {
    title: "Apps",
    pieces: [
      { slug: "sign-in", title: "Sign in", text: "Works with password managers, and marks a wrong email after you leave it." },
      { slug: "settings", title: "Settings", text: "Switches and a select in one tidy list." },
      { slug: "team", title: "People", text: "A list with a menu that opens beside its button." },
      { slug: "project", title: "Project", text: "Three tabs without any JavaScript." },
      { slug: "upload", title: "Uploads", text: "Done, on the way and getting ready." },
      { slug: "empty", title: "Nothing here yet", text: "Says what goes here and how to add it." },
      { slug: "loading", title: "Loading", text: "Holds the place of a post until it arrives." },
    ],
  },
];

const SETUP = '@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;';
const PLAY_CSS = "/* Add @theme or your own CSS here. Whirlwind is already imported. */\n";

const source = async (slug: string) =>
  (await readFile(join(import.meta.dir, "../examples", `${slug}.html`), "utf8")).replaceAll("\r\n", "\n");

/** On this page a piece sits under its own title, so its headings go one level down. Classes decide how they look. */
const belowTitle = (html: string) => html.replace(/<(\/?)h[1-6]\b/g, "<$1h4");

async function piece({ slug, title, text }: Piece): Promise<string> {
  const html = await source(slug);
  // An empty theme keeps the one the visitor already uses.
  const hash = await pack({ html, css: PLAY_CSS, theme: "" });
  return `<section aria-labelledby="${slug}" class="min-w-0">
    <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div class="max-w-xl"><h3 id="${slug}" class="font-semibold">${esc(title)}</h3><p class="mt-0.5 text-sm text-pretty text-muted">${esc(text)}</p></div>
      <div class="flex items-center gap-2"><a href="/play/#${hash}" class="${SECONDARY}">Open in playground<span class="sr-only">, ${esc(title)}</span></a>${copyIcon(html, `Copy, ${title}`)}</div>
    </div>
    <div data-piece class="mt-4 flex flex-col items-center justify-center p-4 sm:p-10 rounded-xl bg-surface shadow-hairline">${belowTitle(html)}</div>
    <details class="mt-2"><summary class="w-fit cursor-pointer py-2.5 text-sm font-medium text-muted hover:text-ink">Show the code</summary>${codePanel(highlight(html), "HTML", `Copy the code, ${title}`)}</details>
  </section>`;
}

/** Every example running, with its code one click away. */
export async function galleryBody(): Promise<string> {
  const groups = await Promise.all(
    GALLERY.map(async ({ title, pieces }) => {
      const shown = await Promise.all(pieces.map(piece));
      return `<div class="mt-14 grid grid-cols-1 gap-12"><h2 class="text-2xl font-semibold tracking-tight">${title}</h2>${shown.join("")}</div>`;
    }),
  );
  return `<main id="main" class="mx-auto max-w-5xl px-4 pt-10 pb-24 sm:px-6">
  <h1 class="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Examples</h1>
  <p class="mt-3 max-w-xl text-pretty text-muted">Copy one into your page, or open it in the playground and change it there. They take the colors of your theme.</p>
  <p class="mt-6 max-w-xl text-sm text-pretty text-muted">Your CSS needs these three lines first. <a href="/docs/components/" class="font-medium text-ink underline decoration-link underline-offset-4">Components</a> explains them.</p>
  <div class="mt-3 max-w-xl">${codePanel(highlight(SETUP, "css"), "CSS")}</div>
  ${groups.join("\n")}
</main>`;
}

/** The same examples for AI tools and anyone who prefers plain text. */
export async function galleryMarkdown(): Promise<string> {
  const pieces = GALLERY.flatMap((group) => group.pieces);
  const parts = await Promise.all(
    pieces.map(async ({ slug, title, text }) => `## ${title}\n\n${text}\n\n\`\`\`html\n${(await source(slug)).trim()}\n\`\`\``),
  );
  return `# Examples\n\nPieces of a page to copy. Your CSS needs these lines first.\n\n\`\`\`css\n${SETUP}\n\`\`\`\n\n${parts.join("\n\n")}\n`;
}
