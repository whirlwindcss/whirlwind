import { SITE } from "./config";
import type { Contributor } from "./contributors";
import { esc } from "./escape";
import { HEADING, movingArrow, SECONDARY } from "./ui";

const GUIDE = `${SITE.repo}/blob/main/CONTRIBUTING.md`;
/** Open places are shown until there are this many people. After that, only the one that invites you is left. */
const PLACES = 20;
const PLACE = "size-14 rounded-full";

const face = ({ login, picture }: Contributor) =>
  `<li class="group"><a href="https://github.com/${esc(login)}" title="${esc(login)}" class="block rounded-full press"><img src="${esc(picture)}" alt="${esc(login)}" width="56" height="56" loading="lazy" decoding="async" class="${PLACE} bg-tint object-cover shadow-hairline transition-[scale] duration-200 ease-out motion-safe:group-hover:scale-110" /></a></li>`;

const invite = `<li><a href="${GUIDE}" aria-label="Your place, read how to contribute" title="Your place" class="${PLACE} grid place-items-center border border-dashed border-link text-link press hover:bg-tint"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" class="size-5"><path d="M12 5v14M5 12h14" /></svg></a></li>`;
const open = `<li aria-hidden="true" class="${PLACE} border border-dashed border-line-strong"></li>`;

/** Everyone who has worked on Whirlwind, and room for the next ones. */
export const community = (people: Contributor[]): string => `<section class="mx-auto max-w-3xl px-4 py-24 text-center sm:(px-6,py-32)">
  <h2 class="${HEADING}"><span class="block font-bold">Built in the open</span> <span class="block font-light">with room for you</span></h2>
  <p class="mx-auto mt-6 max-w-xl text-lg/7 text-balance text-muted">Fix a bug, add an example or make a sentence clearer. Once your work is in, your picture joins the others here.</p>
  <ul aria-label="Contributors" class="mx-auto mt-12 flex max-w-[42rem] flex-wrap justify-center gap-3 scroll-reveal">${people.map(face).join("")}${invite}${open.repeat(Math.max(0, PLACES - people.length - 1))}</ul>
  <a href="${GUIDE}" class="group mt-10 ${SECONDARY}">Start contributing${movingArrow}</a>
</section>`;
