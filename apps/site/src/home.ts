import { COPY_ICONS, movingArrow, PRIMARY, SECONDARY } from "./ui";

const INSTALL = "bun add -d @whirlwindcss/core";

/** The whole homepage. It arrives with the classes it is about. */
export const homeBody = `<main id="main" class="grid min-h-[calc(100svh-3.5rem)] place-items-center px-4 pt-10 pb-24 text-center sm:px-6">
  <div class="flex max-w-full min-w-0 flex-col items-center stagger-40 *:(enter-fade,enter-rise)">
    <button type="button" data-copy="${INSTALL}" aria-label="Copy ${INSTALL}" class="group flex h-11 max-w-full min-w-0 items-center gap-3 rounded-full bg-surface pr-5 pl-4 shadow-hairline press hover:(bg-tint,shadow-control)"><span data-swap class="shrink-0 text-muted group-hover:text-ink">${COPY_ICONS}</span><code class="truncate font-mono text-xs font-medium sm:text-sm">${INSTALL}</code></button>
    <h1 class="mt-6 text-4xl tracking-tight text-balance sm:text-5xl lg:text-6xl"><span class="block font-bold">The CSS framework</span> <span class="block font-light">with motion built in</span></h1>
    <p class="mt-7 max-w-xl text-lg/7 text-balance text-muted">Use the Tailwind classes you know, then add entrances, exits, springs and themes. It all stays in your HTML.</p>
    <div class="mt-10 flex gap-3 max-sm:(w-full,flex-col) sm:*:w-52">
      <a href="/docs/installation/" class="group ${PRIMARY}">Get started${movingArrow}</a>
      <a href="/docs/classes/whirlwind-motion/" class="${SECONDARY}">Browse the classes</a>
    </div>
  </div>
</main>`;
