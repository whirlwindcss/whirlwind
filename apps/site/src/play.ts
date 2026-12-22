import { EXAMPLES } from "./play-examples";
import { THEMES } from "./theme-menu";
import { esc, icon, SECONDARY } from "./ui";

const TABS = [
  { id: "html", label: "HTML", note: "" },
  { id: "css", label: "CSS", note: "" },
  { id: "out", label: "Result", note: "The CSS Whirlwind wrote" },
];
const FIELD =
  "block size-full resize-none bg-transparent p-4 font-mono text-base/7 text-ink sm:text-[0.8125rem]/6 -outline-offset-2 whitespace-pre overflow-auto";

const select = (name: string, label: string, options: [string, string][]) =>
  `<label class="relative flex items-center"><span class="sr-only">${label}</span><select data-${name} autocomplete="off" class="h-11 appearance-none rounded-full bg-raised pr-9 pl-4 text-sm font-medium text-ink shadow-control hover:bg-tint">${options
    .map(([value, text]) => `<option value="${value}">${esc(text)}</option>`)
    .join("")}</select><span class="pointer-events-none absolute right-3 text-muted">${icon("chevron")}</span></label>`;

const tabs = TABS.map(
  ({ id, label }, index) =>
    `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}" class="h-11 rounded-full px-4 text-sm font-medium text-muted hover:text-ink aria-selected:(bg-tint,text-ink)">${label}</button>`,
).join("");

const editor = (id: string, label: string) =>
  `<textarea data-${id} aria-label="${label}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" class="${FIELD}"></textarea>`;

/** The editor beside a live preview. Everything happens in the browser, and nothing is sent anywhere. */
export const playBody = `<main id="main" data-play-root class="flex flex-col gap-3 px-4 pt-2 pb-4 sm:px-6 lg:h-[calc(100svh-3.5rem)]">
  <h1 class="sr-only">Playground</h1>
  <noscript><p class="py-6 text-muted">The playground needs JavaScript.</p></noscript>
  <div data-needs-script class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap gap-2">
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
    <section aria-label="Code" class="flex min-h-0 min-w-0 flex-col rounded-xl bg-surface shadow-hairline max-lg:h-[26rem]">
      <div role="tablist" aria-label="Code" class="flex gap-1 border-b border-line p-1.5">${tabs}</div>
      <div role="tabpanel" id="panel-html" aria-labelledby="tab-html" class="min-h-0 flex-1">${editor("html", "HTML")}</div>
      <div role="tabpanel" id="panel-css" aria-labelledby="tab-css" hidden class="min-h-0 flex-1">${editor("css", "CSS")}</div>
      <div role="tabpanel" id="panel-out" aria-labelledby="tab-out" hidden class="min-h-0 flex-1"><pre data-out tabindex="0" class="${FIELD}"></pre></div>
      <div data-notes role="status" class="max-h-40 overflow-y-auto border-t border-line px-4 py-3 text-sm/6 text-muted empty:hidden"></div>
    </section>
    <iframe data-preview title="Preview" sandbox="allow-same-origin" class="size-full rounded-xl bg-page shadow-hairline max-lg:h-[26rem]"></iframe>
  </div>
</main>`;
