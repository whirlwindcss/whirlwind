import { EXAMPLES } from "./play-examples";
import { THEMES } from "./theme-menu";
import { copyIcon, esc, icon, SECONDARY } from "./ui";

const TABS = [
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "out", label: "Result" },
];

const select = (name: string, label: string, options: [string, string][]) =>
  `<label class="relative flex min-w-0 items-center max-sm:flex-1"><span class="sr-only">${label}</span><select data-${name} autocomplete="off" class="h-11 w-full appearance-none truncate rounded-full bg-raised pr-9 pl-4 text-sm pointer-coarse:text-base font-medium text-ink shadow-control hover:bg-tint">${options
    .map(([value, text]) => `<option value="${value}">${esc(text)}</option>`)
    .join("")}</select><span class="pointer-events-none absolute right-3 text-muted">${icon("chevron")}</span></label>`;

const tabs = TABS.map(
  ({ id, label }, index) =>
    `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}" class="relative h-11 rounded-lg px-3.5 text-sm font-medium text-muted transition-colors duration-200 hover:text-ink aria-selected:text-ink">${label}</button>`,
).join("");

const panels = TABS.map(
  ({ id }, index) =>
    `<div role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" data-${id}${index === 0 ? "" : " hidden"} class="h-full text-base pointer-fine:text-[0.8125rem]"></div>`,
).join("");

/** The editor beside a live preview. Everything happens in the browser, and nothing is sent anywhere. */
export const playBody = `<main id="main" data-play-root class="flex flex-col gap-3 px-4 pt-2 pb-4 sm:px-6 lg:h-[calc(100svh-3.5rem)]">
  <h1 class="sr-only">Playground</h1>
  <noscript><p class="py-6 text-muted">The playground needs JavaScript.</p></noscript>
  <div data-needs-script class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex gap-2 max-sm:w-full">
      ${select(
        "example",
        "Example",
        EXAMPLES.map(({ name }, index) => [String(index), name]),
      )}
      ${select(
        "preview-theme",
        "Theme",
        THEMES.map((name) => [name, `Theme: ${name}`]),
      )}
    </div>
    <div class="flex items-center gap-2">
      <button type="button" data-rerun class="${SECONDARY}">${icon("play")}Play again</button>
      <button type="button" data-share class="${SECONDARY}">Copy link</button>
    </div>
  </div>
  <div class="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
    <section aria-label="Code" data-needs-script data-theme="typhoon" class="flex min-h-0 min-w-0 flex-col rounded-xl bg-page p-1 text-ink shadow-hairline max-lg:h-[26rem]">
      <div class="flex items-center justify-between pr-1.5 pb-1"><div role="tablist" aria-label="Code" class="relative flex gap-1"><span data-tab-pill aria-hidden="true" class="absolute inset-y-0 left-0 rounded-lg bg-tint ease-in-out-cubic motion-safe:(transition-[translate,width],duration-200) forced-colors:border"></span>${tabs}</div><span class="flex items-center gap-2"><span id="leave-editor" class="hidden text-xs text-muted sm:[section:has(.cm-focused)_&]:inline">Esc, then Tab to leave</span><span data-copy-code>${copyIcon(" ")}</span></span></div>
      <div class="min-h-0 flex-1 overflow-hidden rounded-lg bg-raised shadow-hairline has-[.cm-focused]:(outline-2,outline-link)">${panels}</div>
      <div data-notes role="status" class="max-h-40 overflow-y-auto px-3 py-2.5 text-sm/6 text-muted empty:hidden"></div>
    </section>
    <iframe data-preview title="Preview" sandbox="allow-same-origin" class="size-full rounded-xl bg-page shadow-hairline max-lg:h-[26rem]"></iframe>
  </div>
</main>`;
