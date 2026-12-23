import { SITE } from "./config";
import { themeMenu } from "./theme-menu";
import { type IconName, icon, logo, menuBars, repoLink } from "./ui";

export type Section = "docs" | "classes" | "templates" | "examples" | "play" | "themes";
type Link = { section: Section; href: string; label: string };

const LINKS: Link[] = [
  { section: "docs", href: "/docs/installation/", label: "Docs" },
  { section: "classes", href: "/docs/classes/", label: "Classes" },
  { section: "templates", href: "/templates/", label: "Templates" },
];

/** What the Goodies menu holds. */
const GOODIES: (Link & { image: IconName })[] = [
  { section: "examples", href: "/examples/", label: "Examples", image: "boxes" },
  { section: "play", href: "/play/", label: "Playground", image: "code" },
  { section: "themes", href: "/themes/", label: "Themes", image: "theme" },
];

/** Which header link a docs page belongs to. */
export function sectionOf(slug: string): Section {
  if (slug === "themes") return "themes";
  return slug.startsWith("classes") ? "classes" : "docs";
}

const ICON_LINK = "grid size-11 shrink-0 place-items-center rounded-full text-muted hover:(bg-tint,text-ink)";

/** The header's own row. Small text, but still 44 pixels to click. */
const TOP = "flex h-11 items-center px-3 text-xs font-medium";
const topColor = (isCurrent: boolean) => (isCurrent ? "text-ink" : "text-muted hover:text-ink");
const ROW = "flex min-h-11 items-center gap-3 rounded-[0.625rem] px-3 text-sm font-medium hover:bg-tint";
const MENU = "fixed top-14 bottom-auto m-0 rounded-2xl bg-raised p-1.5 text-ink shadow-float enter-fade enter-scale exit-fade exit-scale";

const link = ({ href, label }: Link, isCurrent: boolean, classes: string, before = "") =>
  `<a href="${href}"${isCurrent ? ' aria-current="true"' : ""} class="${classes}">${before}${label}</a>`;

const row = (item: Link, current: Section | undefined, before = "") =>
  link(item, item.section === current, item.section === current ? `${ROW} bg-tint` : ROW, before);

const goodies = (current: Section | undefined) =>
  GOODIES.map((item) => row(item, current, icon(item.image, "size-4.5 text-muted"))).join("");

/** Goodies ends the centered row, so its menu is placed from the middle of the page too. */
const goodiesMenu = (current: Section | undefined) => `<div class="group/goodies">
        <button type="button" popovertarget="goodies" class="${TOP} gap-1 ${topColor(GOODIES.some(({ section }) => section === current))}">Goodies${icon("chevron", "size-3.5 transition-[rotate] duration-150 ease-out group-has-open/goodies:rotate-180 motion-reduce:transition-none")}</button>
        <div popover id="goodies" class="${MENU} right-auto left-1/2 ml-8 w-48 origin-top">${goodies(current)}</div>
      </div>`;

/** The same links for screens too narrow to show them in a row. */
const smallMenu = (current: Section | undefined) => `<div class="group/menu lg:hidden">
        <button type="button" popovertarget="site-menu" aria-label="Menu" class="${ICON_LINK} press">${menuBars("group-has-open/menu")}</button>
        <nav popover id="site-menu" aria-label="Menu" class="${MENU} right-4 left-auto max-h-[calc(100dvh-4.5rem)] w-52 origin-top-right overflow-y-auto overscroll-contain">
          ${LINKS.map((item) => row(item, current)).join("")}
          <p class="mt-1.5 border-t border-line px-3 pt-3 pb-1 text-xs font-medium text-muted">Goodies</p>
          ${goodies(current)}
          <a href="${SITE.repo}" class="${ROW} mt-1.5 sm:hidden">GitHub</a>
        </nav>
      </div>`;

export const header = (current?: Section) => `<header class="sticky top-0 z-20 bg-page">
  <div class="relative flex h-14 items-center justify-between px-4 sm:px-6">
    <div class="flex items-center"><a href="/" class="flex h-11 items-center gap-2 text-lg font-semibold tracking-tight">${logo}whirlwindcss</a><span class="ml-2.5 rounded-full bg-tint px-2 py-0.5 text-xs/4 font-medium text-muted tabular-nums max-sm:hidden">${SITE.version}</span></div>
    <nav aria-label="Main" class="absolute left-1/2 hidden -translate-x-1/2 lg:flex">${LINKS.map((item) => link(item, item.section === current, `${TOP} ${topColor(item.section === current)}`)).join("")}${goodiesMenu(current)}</nav>
    <div class="flex items-center justify-end">
      <button type="button" data-search-open aria-label="Search" class="group flex h-11 items-center gap-2 rounded-full px-3 text-sm text-muted press hover:(bg-tint,text-ink)">${icon("search", "size-4 transition-[scale] duration-150 ease-out motion-safe:group-hover:scale-115")}<kbd data-mod class="font-sans text-xs max-sm:hidden">Ctrl K</kbd></button>
      ${themeMenu}
      ${repoLink(`${ICON_LINK} max-sm:hidden`)}
      ${smallMenu(current)}
    </div>
  </div>
</header>`;
