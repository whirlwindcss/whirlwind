import { GUIDES, type NavGroup, SITE } from "./config";
import { FAMILIES } from "./reference";
import { THEMES, themeMenu } from "./theme-menu";
import { esc, icon, logo, repoLink } from "./ui";

export const NAV: NavGroup[] = [
  ...GUIDES,
  { title: "Class reference", items: FAMILIES.map(({ slug, title }) => ({ slug: `classes/${slug}`, title })) },
];

export const docUrl = (slug: string) => `/docs/${slug}/`;

const ICON_LINK = "grid size-11 shrink-0 place-items-center rounded-full text-muted hover:(bg-tint,text-ink)";

const header = `<header class="sticky top-0 z-20 bg-page">
  <div class="grid h-14 grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6">
    <div class="flex items-center"><a href="/" class="flex h-11 items-center gap-2 text-lg font-semibold tracking-tight">${logo}<span>whirlwind<span class="text-muted">css</span></span></a><span class="ml-2.5 rounded-full bg-tint px-2 py-0.5 text-xs/4 font-medium text-muted tabular-nums max-sm:hidden">${SITE.version}</span></div>
    <a href="/docs/installation/" class="flex h-11 items-center px-3 text-sm font-medium underline-offset-4 hover:underline">Docs</a>
    <div class="flex items-center justify-end">
      <button type="button" data-search-open aria-label="Search" class="group flex h-11 items-center gap-2 rounded-full px-3 text-sm text-muted press hover:(bg-tint,text-ink)">${icon("search", "size-4 transition-[scale] duration-150 ease-out motion-safe:group-hover:scale-115")}<kbd data-mod class="font-sans text-xs max-sm:hidden">Ctrl K</kbd></button>
      ${themeMenu}
      ${repoLink(`${ICON_LINK} max-sm:hidden`)}
    </div>
  </div>
</header>`;

const FOOTER = [
  { title: "Start", links: GUIDES[0].items.map(({ slug, title }) => [docUrl(slug), title]) },
  { title: "What Whirlwind adds", links: GUIDES[1].items.map(({ slug, title }) => [docUrl(slug), title]) },
  {
    title: "More",
    links: [
      ["/docs/themes/", "Themes"],
      ["/docs/theme/", "Theme variables and CSS"],
      ["/docs/cli/", "Command line"],
      ["/docs/classes/whirlwind-motion/", "Class reference"],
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
              `<li><a href="${href}" class="flex min-h-11 items-center text-sm text-muted hover:text-ink lg:min-h-8">${text}</a></li>`,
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

export type Page = { title: string; description: string; body: string; footer?: boolean };

export function page({ title, description, body, footer: hasFooter = true }: Page): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<script>${SAVED_THEME}</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/site.css" />
<script type="module" src="/site.js"></script>
</head>
<body class="overflow-x-clip bg-page font-sans text-ink antialiased">
<a href="#main" class="sr-only focus:(not-sr-only,fixed,top-2,left-2,z-30,rounded-xl,bg-ink,px-4,py-3,text-page)">Skip to content</a>
${header}
${body}
${hasFooter ? footer : ""}
${searchDialog}
</body>
</html>
`;
}
