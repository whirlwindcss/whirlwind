import { CODE } from "./code-colors";
import { themeScreens } from "./home-themes";
import { highlight } from "./markdown";
import { codePanel, copyIcon, esc, movingArrow, PRIMARY, SECONDARY } from "./ui";

const BIG = "text-4xl max-[22rem]:text-3xl tracking-tight text-balance sm:text-5xl lg:text-6xl";
const LEAD = "mx-auto mt-6 max-w-xl text-lg/7 text-balance text-muted";
const title = (bold: string, light: string) =>
  `<h2 class="${BIG}"><span class="block font-bold">${bold}</span> <span class="block font-light">${light}</span></h2>`;

/** Each line lights up as it reaches the middle of the screen. */
const story = `<section class="relative mx-auto grid min-h-[110svh] max-w-4xl content-center px-4 py-32 text-center sm:px-6">
  <h2 class="grid gap-6 text-4xl max-[22rem]:text-3xl font-bold tracking-tight text-balance *:scroll-highlight sm:(gap-10,text-6xl) lg:text-7xl"><span>Your site works.</span> <span>It looks good.</span> <span class="text-link">It just doesn’t move.</span></h2>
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

const settings = `<div class="card p-0 text-left"><h3 class="px-5 pt-5 font-semibold">Notifications</h3><div class="mt-2 divide-y divide-line text-sm font-medium"><label class="flex items-center justify-between gap-4 px-5 py-4">Comments<input type="checkbox" role="switch" class="switch" checked autocomplete="off" /></label><label class="flex items-center justify-between gap-4 px-5 py-4">Weekly summary<input type="checkbox" role="switch" class="switch" autocomplete="off" /></label></div></div>`;
const uploads = `<div class="card p-5 text-left text-sm"><h3 class="font-semibold">Uploading</h3><p class="mt-4 mb-2 flex justify-between"><span>cover.png</span><span class="text-success">Done</span></p><progress class="progress text-success" value="100" max="100" aria-label="cover.png"></progress><p class="mt-4 mb-2 flex justify-between"><span>interview.mp4</span><span class="text-muted">62%</span></p><progress class="progress" value="62" max="100" aria-label="interview.mp4"></progress></div>`;
const project = `<div class="card p-5 text-left"><h3 class="font-semibold">Website refresh</h3><div class="tabs mt-3 text-sm"><label><input type="radio" name="home-project" checked autocomplete="off" />Tasks</label><p class="text-muted">Pick the photos, then write the front page.</p><label><input type="radio" name="home-project" autocomplete="off" />Files</label><p class="text-muted">Nothing here yet. Drop a file to add it.</p></div></div>`;
const actions = `<div class="card flex flex-wrap justify-center gap-3 p-6"><button type="button" class="btn" command="show-modal" commandfor="home-drawer">Open a drawer</button><button type="button" class="btn" popovertarget="home-menu">Open a menu</button>
      <div id="home-menu" popover class="menu text-left"><button type="button" popovertarget="home-menu">Rename</button><button type="button" popovertarget="home-menu">Duplicate</button><hr /><button type="button" popovertarget="home-menu">Delete</button></div>
      <dialog id="home-drawer" class="drawer text-left" closedby="any" aria-labelledby="home-drawer-title"><h3 id="home-drawer-title" class="text-lg font-semibold">Hello from the side</h3><p class="mt-2 text-muted">It slides in, and leaves a little faster than it came.</p><form method="dialog" class="mt-6"><button class="btn btn-primary">Close</button></form></dialog></div>`;
const question = `<div class="card px-5 py-2 text-left text-sm"><details class="accordion" name="home-questions" open><summary>Is it free?</summary><p class="pb-4 text-muted">Yes, all of it.</p></details><details class="accordion" name="home-questions"><summary>Do I need JavaScript?</summary><p class="pb-4 text-muted">None of these components do.</p></details></div>`;

/** The outer columns pass at speeds of their own. The middle one holds the menu, which has to stay beside its button. */
const components = `<section class="mx-auto max-w-6xl px-4 py-24 text-center sm:(px-6,py-32) lg:py-48">
  ${title("Components that", "feel right")}
  <p class="${LEAD}">Go on, press something. They are plain HTML, and each one is a class you can add to.</p>
  <div class="mt-14 grid grid-cols-1 items-center gap-5 sm:grid-cols-2 lg:(mt-24,grid-cols-3)">
    <div class="grid gap-5 lg:scroll-drift-16">${settings}${uploads}</div>
    <div class="grid gap-5">${project}${actions}</div>
    <div class="grid gap-5 lg:-scroll-drift-10 sm:max-lg:col-span-2">${question}<a href="/docs/components/" class="card group block p-5 text-left text-sm hover:bg-surface"><span class="flex items-center justify-between font-semibold">See them all${movingArrow}</span><span class="mt-1 block text-muted">Dialogs, toasts, tooltips and more.</span></a></div>
  </div>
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
export const homeSections = (install: string): string => [story, compare, themeScreens, components, migrate, finish(install)].join("\n");
