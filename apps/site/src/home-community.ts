import { SITE } from "./config";
import type { Contributor } from "./contributors";
import { esc } from "./escape";
import { HEADING, movingArrow, SECONDARY } from "./ui";

const GUIDE = `${SITE.repo}/blob/main/CONTRIBUTING.md`;
/** Open places are shown until there are this many people. After that, only the one that invites you is left. */
const PLACES = 20;
const PLACE = "size-14 rounded-full";
/** Waits longer than usual, so crossing a row of faces does not flash every name. The link already says it to screen readers. */
const tip = (text: string) => `<span role="tooltip" aria-hidden="true" class="group-hover:delay-400">${esc(text)}</span>`;

const face = ({ login, picture }: Contributor) =>
  `<li class="group tooltip"><a href="https://github.com/${esc(login)}" class="block rounded-full press"><img src="${esc(picture)}" alt="${esc(login)}" width="56" height="56" loading="lazy" decoding="async" class="${PLACE} bg-tint object-cover shadow-hairline pointer-fine:will-change-[scale] transition-[scale] duration-200 ease-out motion-safe:group-hover:scale-110" /></a>${tip(login)}</li>`;

const invite = `<li class="group tooltip"><a href="${GUIDE}" aria-label="Your place, read how to contribute" class="${PLACE} grid place-items-center border border-dashed border-link text-link press hover:bg-tint"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" class="size-5"><path d="M12 5v14M5 12h14" /></svg></a>${tip("Your place")}</li>`;
const open = `<li aria-hidden="true" class="${PLACE} border border-dashed border-line-strong"></li>`;

/** Everyone who has worked on Whirlwind, and room for the next ones. The list has its space inside, because `scroll-reveal` keeps the names within it. */
export const community = (people: Contributor[]): string => `<section class="mx-auto max-w-3xl px-4 py-24 text-center sm:(px-6,py-32)">
  <h2 class="${HEADING}"><span class="block font-bold">Built in the open</span> <span class="block font-light">with room for you</span></h2>
  <p class="mx-auto mt-6 max-w-xl text-lg/7 text-balance text-muted">Fix a bug, add an example or make a sentence clearer. Once your work is in, your picture joins the others here.</p>
  <ul aria-label="Contributors" class="mx-auto flex max-w-[42rem] flex-wrap justify-center gap-3 pt-12 scroll-reveal">${people.map(face).join("")}${invite}${open.repeat(Math.max(0, PLACES - people.length - 1))}</ul>
  <a href="${GUIDE}" class="group mt-10 ${SECONDARY}">Start contributing${movingArrow}</a>
</section>`;
