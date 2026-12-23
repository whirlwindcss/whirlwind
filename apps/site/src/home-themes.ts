import { movingArrow, SECONDARY } from "./ui";

/** The first is the theme the page already has, so the screen starts out as part of it. */
const THEMES = [null, "ostro", "meltemi", "sirocco", "williwaw", "typhoon"];

/** One whole screen in one theme. Only the first is read out and reached with the Tab key. */
function screen(theme: string | null, index: number): string {
  const tag = theme ? "p" : "h2";
  return `<div data-layer style="--i:${index}"${theme ? ` data-theme="${theme}" aria-hidden="true"` : ""} class="grid w-[88%] shrink-0 snap-center place-items-center rounded-3xl border border-line bg-page px-4 text-ink">
      <div class="flex max-w-3xl flex-col items-center">
        <${tag} class="text-4xl max-[22rem]:text-3xl tracking-tight text-balance sm:text-6xl lg:text-7xl"><span class="block font-bold">Pick a color</span> <span class="block font-light">get a whole theme</span></${tag}>
        <p class="mt-6 max-w-md text-lg/7 text-balance text-muted">Whirlwind works out the rest, light and dark, and keeps the text readable.</p>
        <a href="/themes/"${theme ? ' tabindex="-1"' : ""} class="group mt-8 ${SECONDARY}">Make your own${movingArrow}</a>
        <code class="mt-6 font-mono text-sm text-muted">${theme ? `data-theme=&quot;${theme}&quot;` : "This page’s theme"}</code>
      </div>
    </div>`;
}

/** The same words in the same place in every theme, so each one only seems to recolor the screen. */
export const themeScreens = `<section data-theme-scroll class="text-center">
  <div data-layers class="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 py-16 sm:px-6">
    ${THEMES.map(screen).join("\n    ")}
  </div>
</section>`;
