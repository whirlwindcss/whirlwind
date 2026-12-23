import { SITE } from "./config";
import { esc } from "./escape";

export { esc };

/** 24 by 24 outline icons, one stroke weight throughout. */
const ICONS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15a2 2 0 0 1-1-1.7V6.5A2.5 2.5 0 0 1 6.5 4h6.8A2 2 0 0 1 15 5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  boxes:
    '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.75"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
} as const;

export type IconName = keyof typeof ICONS;

export const icon = (name: IconName, size = "size-4") =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="${size} shrink-0" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

/** An arrow that leans the way its link goes. The link needs `group`. */
export const movingArrow = icon(
  "arrow",
  "size-4 pointer-fine:will-change-[translate] transition-[translate] duration-150 ease-out motion-safe:group-hover:translate-x-1",
);

const BAR = "h-0.5 rounded-full bg-current transition-[translate,rotate] duration-200 ease-in-out-cubic motion-reduce:transition-none";

/** Two lines that turn into an X. `on` is the variant that says when, such as `group-has-open`. */
export const menuBars = (on: string) =>
  `<span aria-hidden="true" class="grid size-5 content-center gap-1.5"><span class="${BAR} ${on}:(translate-y-1,rotate-45)"></span><span class="${BAR} ${on}:(-translate-y-1,-rotate-45)"></span></span>`;

/** Buttons give under the finger and change background only. Only a `moving` arrow travels on hover. */
const BUTTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-4.5 text-sm font-semibold whitespace-nowrap select-none press";
export const PRIMARY = `${BUTTON} bg-primary text-on-primary hover:bg-primary/88`;
/** A real border and not a shadow. `press` gives a button its own layer, and a phone may trim what is drawn outside it. */
export const SECONDARY = `${BUTTON} border border-line-strong bg-raised bg-clip-padding text-ink hover:bg-hover`;

/** The dotted board demos sit on. */
export const DOTS =
  "rounded-lg bg-surface bg-[image:radial-gradient(var(--color-line)_1px,transparent_1px)] bg-[size:10px_10px] shadow-hairline";
export const demoBoard = (content: string) => `<div class="${DOTS} p-5 sm:p-6">${content}</div>`;
export const KICKER = "font-mono text-xs/6 font-medium tracking-widest uppercase";

/** Ready, copied and failed. app.css shows the one named by data-on. */
export const COPY_ICONS = icon("copy") + icon("check") + icon("close");

/** Copies `text`, or the nearest code block when empty. The icon becomes a tick in place. */
export const copyIcon = (text = "", label = "Copy") =>
  `<button type="button" data-copy="${esc(text)}" aria-label="${esc(label)}" class="relative grid size-8 shrink-0 place-items-center rounded-lg text-muted press after:(absolute,-inset-1.5) hover:(bg-tint,text-ink)"><span data-swap>${COPY_ICONS}</span></button>`;

/** A code window, dark in every theme, with a title bar and a copy button. */
export const codePanel = (highlighted: string, label = "", copyLabel = "Copy") =>
  `<div data-code data-theme="typhoon" class="min-w-0 rounded-xl bg-page p-1 text-ink shadow-hairline"><div class="flex h-9 items-center justify-between pr-0.5 pl-3 text-xs text-muted">${label}${copyIcon("", copyLabel)}</div><div class="rounded-lg bg-raised shadow-hairline">${highlighted}</div></div>`;

/** The one stroke of the logo. */
export const CURL =
  "M2 9.25v4.3a4.4 4.4 0 0 0 8.8 0 4.4 4.4 0 0 0 4.4 4.4c4.2 0 6.8-3.3 6.8-6.7 0-3.1-2.2-5.2-4.7-5.2-2.3 0-3.9 1.6-3.9 3.5 0 1.7 1.2 2.7 2.5 2.7";

/** A "w" drawn in one stroke that ends in a curl of wind. `pathLength` lets app.css redraw it on hover. */
export const logo = `<svg data-logo viewBox="0 0 24 24" aria-hidden="true" class="size-7 text-primary" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" stroke-dasharray="1" d="${CURL}"/></svg>`;

const githubIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" class="size-5" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.090.68-.220.68-.48v-1.7c-2.780.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.620.07-.610.07-.61 1 .07 1.53 1.03 1.53 1.030.89 1.53 2.34 1.09 2.910.830.09-.650.35-1.090.63-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.090.39-1.98 1.03-2.68-.1-.25-.45-1.270.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.020.55 1.380.2 2.400.1 2.650.640.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.940.360.310.680.920.68 1.85V21c0 .270.180.580.690.48A10 10 0 0 0 12 2z"/></svg>`;

export const repoLink = (classes: string) => `<a href="${SITE.repo}" aria-label="GitHub" class="${classes}">${githubIcon}</a>`;

/** Every big homepage heading below the hero, so they all share one size and one line height. */
export const HEADING = "text-4xl max-[24rem]:text-3xl leading-[1.1] tracking-[-0.02em] text-balance sm:text-5xl lg:text-6xl";
