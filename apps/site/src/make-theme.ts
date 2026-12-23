import {
  CORNERS,
  colorCode,
  contrastNote,
  DEFAULTS,
  LONGEST_NAME,
  leastContrast,
  makeTheme,
  PACES,
  previewValues,
  TINTS,
} from "./theme-maker";
import { codePanel, esc, SECONDARY } from "./ui";

const FIELD = "h-11 w-full min-w-0 rounded-xl bg-raised px-3.5 font-mono text-base text-ink shadow-control pointer-fine:text-sm";
const made = makeTheme(DEFAULTS);

const color = (name: "color" | "accent", label: string, value: string) => `<div class="flex items-center gap-2">
        <input type="color" data-${name}-picker value="${value}" aria-label="Pick ${label}" autocomplete="off" class="size-11 shrink-0 cursor-pointer appearance-none rounded-xl bg-raised p-1 shadow-control" />
        <input type="text" data-${name} value="${value}" aria-label="${label[0].toUpperCase()}${label.slice(1)}" aria-describedby="color-note" autocomplete="off" autocapitalize="off" spellcheck="false" class="${FIELD}" />
      </div>`;

const choices = (name: string, label: string, options: Record<string, string>, chosen: string) => `<fieldset>
      <legend class="text-sm font-medium">${label}</legend>
      <div class="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-tint p-1">${Object.entries(options)
        .map(
          ([value, text]) =>
            `<label class="relative grid h-11 cursor-pointer place-items-center rounded-lg text-sm font-medium text-muted hover:text-ink has-checked:(bg-raised,text-ink,shadow-control) has-focus-visible:(outline-2,outline-ink)"><input type="radio" name="${name}" value="${value}"${value === chosen ? " checked" : ""} autocomplete="off" class="absolute inset-0 appearance-none opacity-0" />${text}</label>`,
        )
        .join("")}</div>
    </fieldset>`;

/** The same small page in each theme. Everything on it is a class of ours. */
function preview(scheme: "light" | "dark"): string {
  const style = [...previewValues(DEFAULTS, made[scheme])].map(([name, value]) => `${name}:${value}`).join(";");
  const id = (name: string) => `${scheme}-${name}`;
  return `<section aria-label="${scheme === "light" ? "Light" : "Dark"} theme" data-preview="${scheme}" style="${esc(style)}" class="min-w-0 rounded-2xl border border-line bg-page p-4 text-ink sm:p-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-semibold">${scheme === "light" ? "Light" : "Dark"}</h2>
        <button type="button" class="btn btn-ghost btn-sm" popovertarget="${id("menu")}">Menu</button>
        <div popover id="${id("menu")}" class="menu"><button type="button" popovertarget="${id("menu")}">Rename</button><button type="button" popovertarget="${id("menu")}">Duplicate</button><hr /><button type="button" popovertarget="${id("menu")}">Delete</button></div>
      </div>
      <article class="card mt-4 p-5">
        <div class="flex items-center justify-between gap-3"><h3 class="font-semibold">Team plan</h3><span class="badge badge-primary">New</span></div>
        <p class="mt-1 text-sm text-muted">Everything you need to work together. <a href="/docs/components/" class="text-link underline underline-offset-4">See the components</a></p>
        <input class="input mt-4" type="email" placeholder="you@example.com" aria-label="Email, ${scheme} example" autocomplete="off" />
        <label class="mt-4 flex items-center justify-between gap-3 text-sm">Send me updates<input type="checkbox" role="switch" class="switch" checked autocomplete="off" /></label>
        <progress class="progress mt-5" value="64" max="100" aria-label="Storage used, ${scheme} example"></progress>
        <div class="mt-5 flex flex-wrap gap-2"><button type="button" class="btn btn-primary">Start free</button><button type="button" class="btn">Compare</button></div>
      </article>
      <div class="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-surface p-3"><span class="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-on-accent">Highlight</span><span class="badge badge-success">Paid</span><span class="badge badge-warning">Due</span><span class="badge badge-danger">Failed</span></div>
    </section>`;
}

/** Pick a color, get a light and a dark theme. Everything happens in the browser. */
export const themesBody = `<main id="main" data-theme-maker class="mx-auto max-w-[96rem] px-4 pt-10 pb-20 sm:px-6 lg:px-12">
  <h1 class="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Make a theme</h1>
  <p class="mt-3 max-w-xl text-muted text-pretty">Pick a color. You get a light and a dark theme that go together, with text that is easy to read. To see the ready-made ones, read <a href="/docs/themes/" class="font-medium text-ink underline decoration-link underline-offset-4">Themes</a>.</p>
  <noscript><p class="mt-6">Making a theme needs JavaScript. This is an example.</p></noscript>
  <div class="mt-8 grid noscript:block items-start gap-8 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-10">
    <form data-needs-script class="grid gap-6">
      <div><p class="mb-2 text-sm font-medium">Main color</p>
      ${color("color", "main color", DEFAULTS.color)}
      <p id="color-note" data-color-note role="status" class="mt-2 text-sm text-danger empty:mt-0"></p></div>
      <div>
        <label class="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">Second color for highlights<input type="checkbox" role="switch" data-has-accent autocomplete="off" class="switch" /></label>
        <div data-accent-row hidden class="fold"><div class="p-px pt-2">${color("accent", "second color", "#f59e0b")}</div></div>
      </div>
      ${choices("tint", "Color in the background", TINTS, DEFAULTS.tint)}
      ${choices("corners", "Corners", CORNERS, DEFAULTS.corners)}
      ${choices("pace", "Motion", PACES, DEFAULTS.pace)}
      <div><label for="theme-name" class="text-sm font-medium">Name</label><input type="text" id="theme-name" data-name value="${DEFAULTS.name}" maxlength="${LONGEST_NAME}" autocomplete="off" autocapitalize="off" spellcheck="false" class="${FIELD} mt-2" /></div>
      <button type="button" data-random class="${SECONDARY}">Surprise me</button>
    </form>
    <div class="grid min-w-0 grid-cols-1 gap-6">
      <div class="grid gap-4 md:grid-cols-2">
    ${preview("light")}
    ${preview("dark")}
      </div>
      <p data-contrast role="status" class="text-sm text-muted">${contrastNote(leastContrast(made))}</p>
      <div>
        <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-semibold">Add it to your CSS</h2>
          <div data-needs-script class="flex flex-wrap gap-2"><button type="button" data-link class="${SECONDARY}">Copy link</button><a href="/play/" data-play-link class="${SECONDARY}">Open in playground</a></div>
        </div>
        ${codePanel(`<pre class="shiki" tabindex="0" aria-label="CSS for this theme"><code data-css>${colorCode(made.css)}</code></pre>`, "CSS")}
      </div>
    </div>
  </div>
</main>`;
