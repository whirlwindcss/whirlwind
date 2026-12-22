import { BUILT_IN } from "../../../packages/core/src/themes/built-in";
import { CURL, icon } from "./ui";

export const THEMES = Object.keys(BUILT_IN);

/** Our curl in the theme's own colors. `data-theme` works on any element, so each swatch simply wears its theme. */
const swatch = (theme: string) =>
  `<span data-theme="${theme}" aria-hidden="true" class="relative grid h-7 w-10 shrink-0 place-items-center rounded-full bg-page shadow-hairline"><svg viewBox="0 0 24 24" class="size-5 text-primary" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CURL}"/></svg><span class="absolute right-0.5 bottom-0 size-2 rounded-full bg-accent"></span></span>`;

/** Follows the device: half a light swatch, half a dark one. */
const systemSwatch = `<span aria-hidden="true" class="flex h-7 w-10 shrink-0 overflow-hidden rounded-full shadow-hairline"><span data-theme="light" class="w-1/2 bg-page"></span><span data-theme="dark" class="w-1/2 bg-page"></span></span>`;

const row = (value: string, label: string, chip: string) =>
  `<label class="relative flex min-h-11 cursor-pointer items-center gap-3 rounded-[0.625rem] px-2 text-sm hover:bg-tint has-focus-visible:(outline-2,-outline-offset-2,outline-ink)"><input type="radio" name="theme" value="${value}" autocomplete="off"${value ? "" : " checked"} class="peer sr-only" />${chip}<span class="flex-1 font-medium">${label}</span>${icon("check", "size-4 opacity-0 peer-checked:opacity-100")}</label>`;

const title = (name: string) => name[0].toUpperCase() + name.slice(1);

/** Radio buttons in a popover: arrow keys, Escape and closing on an outside click come with the browser. */
export const themeMenu = `<div class="group/theme" data-needs-script>
      <button type="button" popovertarget="themes" aria-label="Theme" class="group flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted press hover:(bg-tint,text-ink)">${icon("theme", "size-5 transition-[rotate] duration-200 ease-out motion-safe:group-hover:rotate-180")}<span class="max-sm:hidden">Theme</span>${icon("chevron", "size-3.5 max-sm:hidden transition-[rotate] duration-150 ease-out group-has-open/theme:rotate-180 motion-reduce:transition-none")}</button>
      <div popover id="themes" class="fixed top-14 right-4 bottom-auto left-auto m-0 w-60 origin-top-right rounded-2xl bg-raised text-ink shadow-float enter-fade enter-scale exit-fade exit-scale">
        <fieldset class="max-h-[min(26rem,calc(100dvh-5rem))] overflow-y-auto overscroll-contain p-1.5"><legend class="float-left w-full px-2 pt-1.5 pb-2 text-xs font-medium text-muted">Theme</legend>
          ${row("", "System", systemSwatch)}${THEMES.map((name) => row(name, title(name), swatch(name))).join("")}
        </fieldset>
        <div class="border-t border-line p-1.5"><a href="/themes/" class="flex min-h-11 items-center gap-3 rounded-[0.625rem] px-2 text-sm font-medium hover:bg-tint"><span class="grid h-7 w-10 shrink-0 place-items-center rounded-full border border-dashed border-line-strong text-muted">${icon("plus")}</span>Make your own</a></div>
      </div>
    </div>`;
