import { componentNames } from "./component-source";
import { SITE } from "./config";
import type { Contributor } from "./contributors";
import { homeSections } from "./home-sections";
import { THEMES } from "./theme-menu";
import { COPY_ICONS, type IconName, icon, movingArrow, PRIMARY, SECONDARY } from "./ui";

const INSTALL = "bun add -d @whirlwindcss/core";

/** What takes turns under the buttons. Each one is a fact the tests or the engine can back up. */
const FACTS: Array<[IconName, string]> = [
  ["check", `All ${SITE.parity.classes} Tailwind classes work`],
  ["theme", `${THEMES.length} themes built in`],
  ["boxes", `${componentNames().length} components, no JavaScript`],
  ["play", "Reduced motion handled for you"],
];
const facts = FACTS.map(
  ([name, text]) =>
    `<li class="flex items-center justify-center gap-2"><span class="text-primary">${icon(name, "size-3.5")}</span>${text}</li>`,
).join("");

/** The install command, copied with a click. */
const install = (label: string) =>
  `<button type="button" data-copy="${INSTALL}" aria-label="${label}" class="group flex h-11 max-w-full min-w-0 items-center gap-3 rounded-full border border-line bg-surface bg-clip-padding pr-5 pl-4 press hover:bg-hover"><span data-swap class="shrink-0 text-muted group-hover:text-ink">${COPY_ICONS}</span><code class="truncate font-mono text-xs font-medium sm:text-sm">${INSTALL}</code></button>`;

/** Each letter moves on its own, so the word does what it says. Screen readers get it in one piece. */
const moving = (word: string) =>
  `<span class="sr-only">${word}</span><span aria-hidden="true" data-wave class="font-bold text-link">${[...word].map((letter, index) => `<span style="--i:${index}">${letter}</span>`).join("")}</span>`;
const words = (line: string, side: "start" | "end") =>
  line
    .split(" ")
    .map((word) => {
      const text = word === "motion" ? moving(word) : word;
      return `<span data-side="${side}" class="inline-block duration-500 enter-distance-6 enter-fade enter-rise pointer-fine:enter-blur ${side === "start" ? "font-bold" : "font-light"}">${text}</span>`;
    })
    .join(" ");
/** The words arrive one after another, out of a blur. */
const headline = `${words("The CSS framework", "start")}<br />${words("with motion built in", "end")}`;

/** The homepage. */
export const homeBody = (people: Contributor[]): string => `<main id="main">
<section class="grid min-h-[calc(100svh-3.5rem)] place-items-center px-4 pt-10 pb-24 text-center scroll-away sm:px-6" data-hero>
  <div class="flex max-w-full min-w-0 flex-col items-center stagger-40 [&>:not(h1)]:(enter-fade,enter-rise)">
    ${install(`Copy ${INSTALL}`)}
    <h1 class="mt-6 text-4xl max-[24rem]:text-3xl leading-[1.1] tracking-[-0.02em] stagger-60 sm:text-6xl lg:text-7xl">${headline}</h1>
    <p class="mt-7 max-w-xl text-lg/7 text-balance text-muted">Use the Tailwind classes you know, then add entrances, exits, springs and themes. It all stays in your HTML.</p>
    <div class="mt-10 flex gap-3 max-sm:(w-full,flex-col) sm:*:w-52">
      <a href="/docs/installation/" class="group ${PRIMARY}">Get started${movingArrow}</a>
      <a href="/docs/classes/" class="${SECONDARY}">Browse the classes</a>
    </div>
    <ul class="mt-7 cycle text-sm text-muted">${facts}</ul>
  </div>
</section>
${homeSections(install("Copy the install command"), people)}
</main>`;
