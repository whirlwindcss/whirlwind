import { GUIDES, type NavGroup, SITE } from "./config";
import { header, type Section } from "./header";
import { FAMILIES } from "./reference";
import { THEMES } from "./theme-menu";
import { esc, icon } from "./ui";

export const NAV: NavGroup[] = [
  ...GUIDES,
  {
    title: "Class reference",
    items: [{ slug: "classes", title: "Overview" }, ...FAMILIES.map(({ slug, title }) => ({ slug: `classes/${slug}`, title }))],
  },
];

export const docUrl = (slug: string) => `/docs/${slug}/`;

const FOOTER = [
  { title: "Start", links: GUIDES[0].items.map(({ slug, title }) => [docUrl(slug), title]) },
  { title: "What Whirlwind adds", links: GUIDES[1].items.map(({ slug, title }) => [docUrl(slug), title]) },
  {
    title: "More",
    links: [
      ["/docs/themes/", "Themes"],
      ["/themes/", "Make a theme"],
      ["/templates/", "Templates"],
      ["/examples/", "Examples"],
      ["/docs/theme/", "Theme variables and CSS"],
      ["/docs/cli/", "Command line"],
      ["/docs/ai/", "AI tools"],
      ["/docs/classes/", "Class reference"],
      [SITE.repo, "GitHub"],
    ],
  },
];

const footer = `<footer class="border-t border-line">
  <div class="mx-auto max-w-[96rem] px-4 pt-10 pb-12 sm:px-6 lg:px-12">
    <nav aria-label="Footer" class="grid gap-8 sm:grid-cols-3">${FOOTER.map(
      ({ title, links }) =>
        `<div><p class="text-sm font-semibold">${title}</p><ul class="mt-2">${links
          .map(
            ([href, text]) =>
              `<li><a href="${href}" class="flex min-h-11 w-fit items-center text-sm text-muted hover:text-ink lg:min-h-8">${text}</a></li>`,
          )
          .join("")}</ul></div>`,
    ).join("")}</nav>
    <p class="mt-10 text-sm text-muted">Whirlwind CSS is a separate project, not made by or affiliated with Tailwind Labs.</p>
  </div>
</footer>`;

const searchDialog = `<dialog data-search aria-label="Search the docs" class="mx-auto mt-[12vh] mb-auto w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-raised text-ink shadow-float enter-fade enter-scale exit-fade exit-scale backdrop:bg-black/40">
  <div class="flex items-center gap-3 border-b border-line pr-2 pl-4 text-muted">
    ${icon("search", "size-5")}
    <input type="search" aria-label="Search" placeholder="Try hover, spring or grid-cols" autocomplete="off" spellcheck="false" class="h-14 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-muted" />
    <form method="dialog"><button aria-label="Close search" class="grid size-11 place-items-center rounded-lg press hover:(bg-tint,text-ink)">${icon("close")}</button></form>
  </div>
  <div class="max-h-[50vh] overflow-y-auto p-1.5">
    <p data-status role="status" class="px-3 py-2.5 text-sm text-muted empty:hidden">Type a class or a topic</p>
    <ul></ul>
  </div>
  <template><li><a href="/" class="flex min-h-11 items-center justify-between gap-4 rounded-[0.625rem] px-3 py-2 text-sm hover:bg-tint focus:(bg-tint,outline-none)"><span class="font-medium break-all"></span><span class="shrink-0 text-xs text-muted"></span></a></li></template>
</dialog>`;

/** Runs before the first paint, so a saved theme never flashes the other one. */
const SAVED_THEME = `try{const t=localStorage.getItem("theme");if(${JSON.stringify(THEMES)}.includes(t))document.documentElement.dataset.theme=t}catch{}`;

export type Page = { title: string; description: string; body: string; footer?: boolean; section?: Section; script?: string };

/** The picture shown when a page is shared. */
const previewImage = SITE.url
  ? `<meta property="og:image" content="${esc(SITE.url)}/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="The Whirlwind CSS logo" />
<meta name="twitter:card" content="summary_large_image" />`
  : "";

export function page({ title, description, body, footer: hasFooter = true, section, script }: Page): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Whirlwind CSS" />
${previewImage}
<script>${SAVED_THEME}</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/site.css" />
<script type="module" src="/site.js"></script>${script ? `\n<script type="module" src="${script}"></script>` : ""}
</head>
<body class="overflow-x-clip bg-page font-sans text-ink antialiased">
<a href="#main" class="sr-only focus:(not-sr-only,fixed,top-2,left-2,z-30,rounded-xl,bg-ink,px-4,py-3,text-page)">Skip to content</a>
${header(section)}
${body}
${hasFooter ? footer : ""}
${searchDialog}
</body>
</html>
`;
}
