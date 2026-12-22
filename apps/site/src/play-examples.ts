export type Example = { name: string; html: string; css: string };

/** What the CSS tab starts with. Whirlwind, its components and every theme are already there. */
const NO_CSS = "/* Add @theme or your own CSS here. Whirlwind is already imported. */\n";

/** Short pieces that each show one thing. The first is there when the page opens. */
export const EXAMPLES: Example[] = [
  {
    name: "Card",
    css: NO_CSS,
    html: `<article class="mx-auto max-w-sm rounded-2xl bg-raised p-6
                shadow-lg enter-fade enter-rise">
  <h1 class="text-lg font-semibold text-ink">Changes saved</h1>
  <p class="mt-1 text-muted">Your site is up to date.</p>
  <button class="mt-5 h-11 rounded-lg bg-primary px-4
                 font-medium text-on-primary press">
    View it
  </button>
</article>
`,
  },
  {
    name: "Dialog",
    css: NO_CSS,
    html: `<button class="btn btn-danger" commandfor="leave" command="show-modal">
  Delete project
</button>

<dialog id="leave" class="dialog">
  <h2 class="text-lg font-semibold">Delete this project?</h2>
  <p class="mt-2 text-muted">You cannot undo this.</p>
  <form method="dialog" class="mt-6 flex justify-end gap-2">
    <button class="btn">Keep it</button>
    <button class="btn btn-danger">Delete</button>
  </form>
</dialog>
`,
  },
  {
    name: "Menu button",
    css: NO_CSS,
    html: `<div class="group">
  <button popovertarget="menu" aria-label="Menu"
          class="grid size-11 place-items-center rounded-full
                 bg-raised text-ink shadow press">
    <span class="morph-menu group-has-open:morph-on"></span>
  </button>

  <div popover id="menu" class="menu">
    <a href="#">Profile</a>
    <a href="#">Settings</a>
  </div>
</div>
`,
  },
  {
    name: "Staggered list",
    css: NO_CSS,
    html: `<ul class="mx-auto grid max-w-xs gap-2 stagger-50
           *:(rounded-xl,bg-raised,p-4,text-ink,shadow-sm,enter-fade,enter-rise)">
  <li>Draft</li>
  <li>Review</li>
  <li>Publish</li>
</ul>
`,
  },
  {
    name: "Springs",
    css: `@theme {
  --spring-wobbly: 0.6;
  --spring-wobbly--duration: 700ms;
}
`,
    html: `<div class="flex justify-center gap-4 pt-10
            **:data-box:(size-20,rounded-2xl,bg-primary,transition-transform)">
  <!-- The wrapper stays put, so the box never leaves the mouse. -->
  <div class="group"><div data-box class="spring group-hover:-translate-y-4"></div></div>
  <div class="group"><div data-box class="spring-bouncy group-hover:-translate-y-4"></div></div>
  <div class="group"><div data-box class="spring-wobbly group-hover:-translate-y-4"></div></div>
</div>
`,
  },
];
