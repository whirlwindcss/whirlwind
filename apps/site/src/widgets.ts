import { CURVE, curvePath } from "./curve";
import { THEMES } from "./theme-menu";
import { copyIcon, DOTS, demoBoard, type IconName, icon, PRIMARY, SECONDARY } from "./ui";

let count = 0;
const nextId = (name: string) => `${name}-${++count}`;

/** Sliders for bounce and duration. Works on the engine's own spring maths. */
function tuner(): string {
  const id = nextId("tuner");
  const slider = (name: string, label: string, range: string, shown: string) => `<div>
      <div class="flex justify-between text-sm"><label for="${id}-${name}" class="font-medium">${label}</label><span data-value="${id}-${name}" class="font-mono text-muted tabular-nums">${shown}</span></div>
      <input type="range" id="${id}-${name}" data-${name} ${range} autocomplete="off" class="slider mt-2" />
    </div>`;
  return `<div data-tuner class="grid md:grid-cols-[1.35fr_1fr] ${DOTS}">
  <div class="@container flex min-w-0 flex-col justify-center border-line p-6 max-md:border-b md:border-r">
    <svg viewBox="0 0 ${CURVE.width} ${CURVE.height}" preserveAspectRatio="none" role="img" aria-label="Spring curve, progress over time" class="block h-40 w-full overflow-visible">
      <path d="M0 ${CURVE.target}H${CURVE.width}" class="stroke-line-strong" stroke-dasharray="3 5" fill="none" vector-effect="non-scaling-stroke" />
      <path data-path d="${curvePath(0.2)}" class="fill-none stroke-primary stroke-[2.5]" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
    </svg>
    <div class="relative mt-5"><span aria-hidden="true" class="absolute top-1/2 h-px w-[78cqw] bg-line-strong"></span><div data-ball class="relative size-11 rounded-2xl bg-primary" style="transition-property:translate"></div></div>
  </div>
  <div class="flex min-w-0 flex-col gap-5 p-6">
    ${slider("bounce", "Bounce", 'min="0" max="0.9" step="0.05" value="0.2"', "0.2")}
    ${slider("duration", "Duration", 'min="100" max="600" step="10" value="300"', "300ms")}
    <div class="mt-auto flex items-center justify-between gap-2 rounded-full bg-raised py-1.5 pr-2 pl-4.5 shadow-control"><code data-class class="truncate font-mono text-sm">spring-[0.2,300ms]</code>${copyIcon("spring-[0.2,300ms]")}</div>
    <button type="button" data-play class="${PRIMARY}">Play</button>
  </div>
</div>`;
}

/** A demo on the dotted board, with the classes it uses underneath. */
const board = (demo: string, classes: string) =>
  demoBoard(
    `${demo}<p class="mt-6 font-mono text-xs/5 text-link">${classes.replace(/\S+/g, (name) => `<span class="inline-block">${name}</span>`)}</p>`,
  );

function pressDemo(): string {
  return board(
    `<div class="grid h-40 place-items-center"><div class="flex flex-wrap justify-center gap-3"><button type="button" class="${PRIMARY}">Press me</button><button type="button" class="${SECONDARY}">Me too</button></div></div>`,
    "press",
  );
}

function staggerDemo(): string {
  const id = nextId("list");
  const bar = (width: string) =>
    `<li class="flex items-center gap-3 enter-fade enter-rise"><span class="size-5 rounded-full bg-primary"></span><span class="h-2 rounded-full bg-tint ${width}"></span></li>`;
  return board(
    `<div class="flex h-40 flex-col justify-between">
    <ul id="${id}" aria-hidden="true" class="flex flex-col gap-2 stagger-30">${["w-4/5", "w-3/5", "w-2/3", "w-1/2"].map(bar).join("")}</ul>
    <button type="button" data-replay="${id}" class="${SECONDARY} self-start">Play again</button>
  </div>`,
    "stagger-30 enter-fade enter-rise",
  );
}

/** Each entrance with the exit that undoes it. */
const MOTIONS = [
  ["Rise", "enter-fade enter-rise exit-fade exit-fall"],
  ["Fall", "enter-fade enter-fall exit-fade exit-rise"],
  ["Left", "enter-fade enter-from-left exit-fade exit-to-left"],
  ["Right", "enter-fade enter-from-right exit-fade exit-to-right"],
  ["Scale", "enter-fade enter-scale exit-fade exit-scale"],
  ["Blur", "enter-fade enter-blur exit-fade exit-blur"],
  ["Fade", "enter-fade exit-fade"],
];

/** One card that leaves and comes back the way you pick, so one motion plays at a time. */
function motionDemo(): string {
  const [, first] = MOTIONS[0];
  const options = MOTIONS.map(
    ([label, classes], index) =>
      `<button type="button" data-motion="${classes}" aria-pressed="${index === 0}" class="h-11 rounded-full px-4 text-sm font-medium text-muted press hover:text-ink aria-pressed:(bg-raised,text-ink,shadow-control)">${label}</button>`,
  ).join("");
  return `<div data-motion-picker class="${DOTS}">
  <div class="grid h-52 place-items-center px-5 sm:h-64">
    <div data-card class="flex w-full max-w-xs items-center gap-3.5 rounded-2xl bg-raised p-4 shadow-float enter-distance-4 exit-distance-4 ${first}">
      <span class="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-on-primary">${icon("check", "size-4.5")}</span>
      <div class="min-w-0"><p class="text-sm font-semibold">Changes saved</p><p class="text-sm text-muted">Your site is up to date.</p></div>
    </div>
  </div>
  <div class="flex flex-col items-center gap-4 px-4 pb-5">
    <div data-needs-script role="group" aria-label="Motion" class="flex flex-wrap justify-center gap-1">${options}</div>
    <div class="flex max-w-full items-center gap-2 rounded-2xl bg-raised py-1.5 pr-2 pl-4 shadow-control"><code data-class class="min-w-0 font-mono text-xs/5 text-link">${first}</code>${copyIcon(first)}</div>
  </div>
</div>`;
}

/** Four toggles. Each only flips aria-pressed, and the icons follow. */
function morphsDemo(): string {
  const toggle = (label: string, content: string) =>
    `<button type="button" data-press aria-pressed="false" aria-label="${label}" class="group grid size-14 place-items-center rounded-2xl bg-raised text-ink shadow-control press">${content}</button>`;
  const pair = (off: IconName, on: IconName) => `<span class="morph">${icon(off, "size-6")}${icon(on, "size-6")}</span>`;
  return demoBoard(
    `<div class="flex h-24 items-center justify-center gap-4">${toggle("Play", pair("play", "pause"))}${toggle("Dark mode", pair("sun", "moon"))}${toggle("Menu", `<span class="morph-menu"></span>`)}${toggle("More", `<span class="morph-plus"></span>`)}</div>`,
  );
}

/** One button that opens and closes text of any length. */
function foldDemo(): string {
  const id = nextId("fold");
  return board(
    `<div class="mx-auto min-h-40 max-w-sm"><button type="button" data-fold aria-expanded="false" aria-controls="${id}" class="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-raised px-4 text-sm font-medium shadow-control press">Shipping<span class="morph-plus"></span></button>
    <div id="${id}" class="fold" hidden><div><p class="px-4 pt-3 text-sm text-muted">Orders leave our warehouse within a day. You get an email with a tracking link as soon as yours is on its way.</p></div></div></div>`,
    "fold morph-plus",
  );
}

/** Every built-in theme at once. Each card only sets `data-theme`. */
const themesDemo = (): string =>
  `<div class="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">${THEMES.map(
    (name) =>
      `<div data-theme="${name}" class="rounded-xl bg-page p-3.5 text-ink shadow-hairline"><p class="text-sm font-semibold">${name}</p><p class="mt-0.5 text-xs text-muted">Quieter text</p><div class="mt-3 flex gap-1.5 text-xs font-medium"><span class="rounded-md bg-primary px-2 py-1 text-on-primary">Primary</span><span class="rounded-md bg-accent px-2 py-1 text-on-accent">Accent</span></div></div>`,
  ).join(
    "",
  )}<a href="/themes/" class="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-medium text-ink hover:bg-tint">${icon("plus", "size-5")}Make your own</a></div>`;

/** The demos guides can place with {{name}}. */
export const widgets = (): Record<string, string> => ({
  tuner: tuner(),
  themes: themesDemo(),
  morphs: morphsDemo(),
  fold: foldDemo(),
  motion: motionDemo(),
  press: pressDemo(),
  stagger: staggerDemo(),
});
