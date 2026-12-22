import { SITE } from "./config";
import { themeMenu } from "./theme-menu";
import { icon, logo, menuBars, repoLink } from "./ui";

export type Section = "docs" | "classes" | "themes" | "examples" | "play";

const LINKS: { section: Section; href: string; label: string }[] = [
  { section: "docs", href: "/docs/installation/", label: "Docs" },
  { section: "classes", href: "/docs/classes/", label: "Classes" },
  { section: "themes", href: "/themes/", label: "Themes" },
  { section: "examples", href: "/examples/", label: "Examples" },
  { section: "play", href: "/play/", label: "Playground" },
];

/** Which header link a docs page belongs to. */
export function sectionOf(slug: string): Section {
  if (slug === "themes") return "themes";
  return slug.startsWith("classes") ? "classes" : "docs";
}

const ICON_LINK = "grid size-11 shrink-0 place-items-center rounded-full text-muted hover:(bg-tint,text-ink)";

const links = (current: Section | undefined, classes: string, active: string, idle: string) =>
  LINKS.map(
    ({ section, href, label }) =>
      `<a href="${href}"${section === current ? ' aria-current="true"' : ""} class="${classes} ${section === current ? active : idle}">${label}</a>`,
  ).join("");

/** The same links for screens too narrow to show them in a row. */
const smallMenu = (current: Section | undefined) => `<div class="group/menu lg:hidden">
        <button type="button" popovertarget="site-menu" aria-label="Menu" class="${ICON_LINK} press">${menuBars("group-has-open/menu")}</button>
        <nav popover id="site-menu" aria-label="Menu" class="fixed top-14 right-4 bottom-auto left-auto m-0 w-52 origin-top-right rounded-2xl bg-raised p-1.5 text-ink shadow-float enter-fade enter-scale exit-fade exit-scale">
          ${links(current, "flex min-h-11 items-center rounded-[0.625rem] px-3 text-sm font-medium hover:bg-tint", "bg-tint", "")}
          <a href="${SITE.repo}" class="flex min-h-11 items-center rounded-[0.625rem] px-3 text-sm font-medium hover:bg-tint sm:hidden">GitHub</a>
        </nav>
      </div>`;

export const header = (current?: Section) => `<header class="sticky top-0 z-20 bg-page">
  <div class="relative flex h-14 items-center justify-between px-4 sm:px-6">
    <div class="flex items-center"><a href="/" class="flex h-11 items-center gap-2 text-lg font-semibold tracking-tight">${logo}whirlwindcss</a><span class="ml-2.5 rounded-full bg-tint px-2 py-0.5 text-xs/4 font-medium text-muted tabular-nums max-sm:hidden">${SITE.version}</span></div>
    <nav aria-label="Main" class="absolute left-1/2 hidden -translate-x-1/2 lg:flex">${links(current, "flex h-11 items-center px-3.5 text-sm font-medium", "text-ink", "text-muted hover:text-ink")}</nav>
    <div class="flex items-center justify-end">
      <button type="button" data-search-open aria-label="Search" class="group flex h-11 items-center gap-2 rounded-full px-3 text-sm text-muted press hover:(bg-tint,text-ink)">${icon("search", "size-4 transition-[scale] duration-150 ease-out motion-safe:group-hover:scale-115")}<kbd data-mod class="font-sans text-xs max-sm:hidden">Ctrl K</kbd></button>
      ${themeMenu}
      ${repoLink(`${ICON_LINK} max-sm:hidden`)}
      ${smallMenu(current)}
    </div>
  </div>
</header>`;
