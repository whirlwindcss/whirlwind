import { CODE } from "./code-colors";
import type { Contributor } from "./contributors";
import { community } from "./home-community";
import { themeScreens } from "./home-themes";
import { highlight } from "./markdown";
import { codePanel, copyIcon, esc, HEADING, icon, movingArrow, PRIMARY, SECONDARY } from "./ui";

const LEAD = "mx-auto mt-6 max-w-xl text-lg/7 text-balance text-muted";
const title = (bold: string, light: string) =>
  `<h2 class="${HEADING}"><span class="block font-bold">${bold}</span> <span class="block font-light">${light}</span></h2>`;

/** Each line lights up as it reaches the middle of the screen. */
const story = `<section class="relative mx-auto grid min-h-[110svh] max-w-4xl content-center px-4 py-32 text-center sm:px-6">
  <h2 class="grid gap-2 font-bold *:scroll-highlight ${HEADING}"><span>Your site works.</span> <span>It looks good.</span> <span class="text-link">It just doesn’t move.</span></h2>
  <p class="${LEAD} scroll-highlight">Menus pop in and dialogs vanish. A little motion shows people where things come from and where they go.</p>
</section>`;

/** The same menu twice. Same curve, same times, same distance. */
export const TAILWIND_ONLY =
  "origin-top opacity-0 transition-[opacity,scale,display,overlay] transition-discrete duration-120 ease-[cubic-bezier(0.23,1,0.32,1)] open:opacity-100 open:duration-180 starting:open:opacity-0 motion-safe:scale-95 motion-safe:open:scale-100 motion-safe:starting:open:scale-95";
export const WITH_WHIRLWIND = "origin-top enter-fade enter-scale exit-fade exit-scale";

const menuCode = (classes: string) => `<button popovertarget="menu">Options</button>

<div id="menu" popover class="${classes}">
  …
</div>`;

function side(id: string, classes: string, visibility: string): string {
  const items = ["Rename", "Duplicate", "Delete"].map((name) => `<button type="button" popovertarget="${id}">${name}</button>`).join("");
  return `<div data-side-of="${id}" class="col-start-1 row-start-1 grid min-w-0 grid-cols-1 content-stretch gap-6 max-lg:grid-rows-[1fr_auto] lg:(grid-cols-[1fr_13rem],gap-8) ${visibility}">
      <div data-wrap class="text-left">${codePanel(highlight(menuCode(classes)), "HTML")}</div>
      <div class="flex justify-center lg:pt-9"><button type="button" class="btn btn-lg self-start" popovertarget="${id}">Options</button><div id="${id}" popover data-compare-menu class="${classes}">${items}</div></div>
    </div>`;
}

const compare = `<section data-compare-section class="group/compare mx-auto max-w-5xl px-4 py-24 text-center sm:(px-6,py-32)">
  ${title("Say what it does", "not how to do it")}
  <p class="${LEAD}">Tailwind can fade a menu in and out. You just have to spell out every step. Whirlwind has a word for it.</p>
  <label class="mx-auto mt-10 flex min-h-11 w-fit cursor-pointer items-center gap-4 text-sm font-medium"><span class="group-has-[[data-compare]:checked]/compare:text-muted">Tailwind only</span><input type="checkbox" role="switch" data-compare class="switch" aria-label="Show it with Whirlwind" autocomplete="off" /><span class="text-muted group-has-[[data-compare]:checked]/compare:text-ink">With Whirlwind</span></label>
  <div class="mt-8 grid grid-cols-1">
    ${side("menu-tailwind", TAILWIND_ONLY, "group-has-[[data-compare]:checked]/compare:invisible")}
    ${side("menu-whirlwind", WITH_WHIRLWIND, "invisible group-has-[[data-compare]:checked]/compare:visible")}
  </div>
  <p class="mt-6 text-sm text-muted">Both menus run the code you see, and both move the same way.</p>
</section>`;

const TASKS = [
  { id: "photos", name: "Pick the photos", isDone: true },
  { id: "front", name: "Write the front page", isDone: false },
  { id: "menu", name: "Add the menu", isDone: false },
  { id: "phone", name: "Try it on a phone", isDone: false },
];
/** Opens toward the middle of the card. Safari drops the border and shadow of a menu that has flipped, so both are written out here. */
const INWARD = "origin-top-right [border-style:solid] [box-shadow:var(--shadow-lg)] [position-area:block-end_span-inline-start]";
const taskRow = ({ id, name, isDone }: (typeof TASKS)[number]) =>
  `<li class="flex items-center justify-between gap-3"><label class="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-3"><input type="checkbox" class="checkbox peer"${isDone ? " checked" : ""} autocomplete="off" /><span class="transition-colors duration-150 peer-checked:(text-muted,line-through)">${name}</span></label><button type="button" popovertarget="home-${id}" aria-label="Options for ${name}" class="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-muted press hover:(bg-tint,text-ink)">${icon("more", "size-5")}</button><div id="home-${id}" popover class="menu ${INWARD}">${["Rename", "Duplicate"].map((action) => `<button type="button" popovertarget="home-${id}">${action}</button>`).join("")}<hr /><button type="button" popovertarget="home-${id}">Delete</button></div></li>`;

const upload = (name: string, percent: number) =>
  `<li><p class="mb-2 flex justify-between gap-4"><span>${name}</span>${percent === 100 ? '<span class="text-success">Done</span>' : `<span class="text-muted">${percent}%</span>`}</p><progress class="progress${percent === 100 ? " text-success" : ""}" value="${percent}" max="100" aria-label="${name}"></progress></li>`;

const setting = (name: string, isOn: boolean) =>
  `<label class="flex min-h-13 cursor-pointer items-center justify-between gap-4">${name}<input type="checkbox" role="switch" class="switch"${isOn ? " checked" : ""} autocomplete="off" /></label>`;

const newTask = `<dialog id="home-new-task" class="dialog text-left" closedby="any" aria-labelledby="home-new-task-title"><h3 id="home-new-task-title" class="text-lg font-semibold">New task</h3><form method="dialog" class="mt-4 grid gap-4"><div class="field"><label for="home-task-name">What needs doing?</label><input class="input" id="home-task-name" name="task" autocomplete="off" /></div><div class="field"><label for="home-task-who">Who does it?</label><select class="select" id="home-task-who" name="who"><option>Mara</option><option>Jun</option><option>Anyone</option></select></div><div class="mt-2 flex justify-end gap-3"><button type="button" class="btn" command="close" commandfor="home-new-task">Cancel</button><button class="btn btn-primary">Add task</button></div></form></dialog>`;
const saved = `<div id="home-saved" popover role="status" class="toast">Settings saved<button type="button" popovertarget="home-saved" class="btn btn-ghost btn-sm -my-1 -mr-2">Close</button></div>`;

/** The panels share a least height, so changing tabs does not move the page. */
const PANEL = "min-h-60 text-sm font-medium";
const app = `<div class="card mx-auto max-w-2xl p-0 text-left">
    <div class="flex items-center justify-between gap-4 p-5 sm:px-6"><h3 class="text-lg font-semibold">Website refresh</h3><button type="button" class="btn btn-primary btn-sm max-sm:min-h-11" command="show-modal" commandfor="home-new-task">New task</button></div>
    <div class="tabs px-2 pb-4 sm:px-3">
      <label><input type="radio" name="home-app" checked autocomplete="off" />Tasks</label>
      <ul class="px-3 ${PANEL}">${TASKS.map(taskRow).join("")}</ul>
      <label><input type="radio" name="home-app" autocomplete="off" />Files</label>
      <ul class="grid content-start gap-6 px-3 ${PANEL}">${upload("cover.png", 100)}${upload("interview.mp4", 62)}${upload("plan.pdf", 18)}</ul>
      <label><input type="radio" name="home-app" autocomplete="off" />Settings</label>
      <div class="px-3 ${PANEL}">${setting("Email me about comments", true)}${setting("Weekly summary", false)}${setting("Show finished tasks", true)}<button type="button" class="btn mt-4" popovertarget="home-saved">Save</button></div>
    </div>
  </div>${newTask}${saved}`;

/** One small app, so the components are met the way they are used. */
const components = `<section class="mx-auto max-w-6xl px-4 py-24 text-center sm:(px-6,py-32)">
  ${title("Components that", "feel right")}
  <p class="${LEAD}">Go on, press something. It is all plain HTML with a class on each part, and no JavaScript.</p>
  <div class="mt-14 scroll-reveal">${app}</div>
  <div class="mt-8 flex justify-center gap-3 max-sm:flex-col sm:*:w-52"><a href="/docs/components/" class="group ${SECONDARY}">See all components${movingArrow}</a><a href="/docs/classes/" class="${SECONDARY}">Browse the classes</a></div>
</section>`;

const MIGRATE = "npx @whirlwindcss/core migrate";
const line = (text: string, color: string) => `<span style="color:${color}">${esc(text)}</span>`;
/** What the command prints for a small Vite project. The tests run it and compare. */
export const MIGRATE_OUTPUT = `Would change

  src/app.css:1
    - @import "tailwindcss";
    + @import "@whirlwindcss/core";
  vite.config.ts:1
    - import tailwindcss from "@tailwindcss/vite";
    + import whirlwind from "@whirlwindcss/core/vite";`;
const terminal = [
  line(`$ ${MIGRATE}`, CODE.plain),
  "",
  ...MIGRATE_OUTPUT.split("\n").map((text) =>
    line(text, /^\s+- /.test(text) ? CODE.tag : /^\s+\+ /.test(text) ? CODE.property : CODE.quiet),
  ),
].join("\n");

const migrate = `<section class="mx-auto max-w-3xl px-4 py-24 text-center sm:(px-6,py-32)">
  ${title("Already on Tailwind?", "Bring it along")}
  <p class="${LEAD}">Your classes stay as they are. One command shows what would change, and changes nothing until you say so.</p>
  <div class="mt-12 scroll-reveal text-left">
    <div data-code data-theme="typhoon" class="rounded-xl bg-page p-1 text-ink shadow-hairline"><div class="flex h-9 items-center justify-between pr-0.5 pl-3 text-xs text-muted">Terminal${copyIcon(MIGRATE, "Copy the command")}</div><div class="rounded-lg bg-raised shadow-hairline"><pre class="shiki" tabindex="0" aria-label="What migrate shows"><code>${terminal}</code></pre></div></div>
  </div>
  <a href="/docs/moving-from-tailwind/" class="group mt-8 ${SECONDARY}">How moving works${movingArrow}</a>
</section>`;

const finish = (install: string) => `<section class="grid min-h-[80svh] place-items-center px-4 py-32 text-center sm:px-6">
  <div class="flex max-w-full min-w-0 flex-col items-center scroll-reveal">
    ${title("Now make", "something move")}
    <div class="mt-10 max-w-full">${install}</div>
    <div class="mt-6 flex gap-3 max-sm:(w-full,flex-col) sm:*:w-52"><a href="/docs/installation/" class="group ${PRIMARY}">Get started${movingArrow}</a><a href="/play/" class="${SECONDARY}">Try it here</a></div>
  </div>
</section>`;

/** Everything below the first screen, in the order it tells its story. */
export const homeSections = (install: string, people: Contributor[]): string =>
  [story, compare, themeScreens, components, migrate, community(people), finish(install)].join("\n");
