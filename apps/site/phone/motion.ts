import type { Page } from "playwright";
import { type Engine, type Phone, visit } from "./browsers.ts";

/** Fewer different frames than this is a jump. */
const SMOOTH = 4;
/** Played slowly, so a slow computer sees enough frames too. What jumps has nothing to slow down. */
const SPEED = 0.25;
const RECORD_MS = 1400;

interface Move {
  page: string;
  name: string;
  tap: string;
  /** What should move. */
  watch: string;
  /** Watches a part drawn in CSS, such as the line under a tab. */
  part?: "::before" | "::after";
  /** How it goes back. Without this, a second tap does. */
  close?: "script" | "never";
  /** Known not to move, and why nothing can be done about it. */
  jumps?: { engine: Engine; when: "opening" | "closing"; why: string };
}

const DOCS = "/docs/components/";
const MENU = {
  engine: "safari",
  when: "closing",
  why: "a closed menu lets go of its button, so it would leave from the wrong place",
} as const;

export const MOVES: Move[] = [
  {
    page: DOCS,
    name: "accordion",
    tap: "[data-demo] details.accordion:nth-of-type(2) summary",
    watch: "[data-demo] details.accordion:nth-of-type(2)",
  },
  {
    page: DOCS,
    name: "tabs",
    tap: "[data-demo] .tabs > label:nth-of-type(2)",
    watch: "[data-demo] .tabs, [data-demo] .tabs > label",
    part: "::before",
    close: "never",
  },
  { page: DOCS, name: "switch", tap: "[data-demo] .switch", watch: "[data-demo] .switch", part: "::before" },
  { page: DOCS, name: "dialog", tap: "[commandfor=confirm]", watch: "#confirm", close: "script" },
  { page: DOCS, name: "drawer", tap: "[commandfor=cart]", watch: "#cart", close: "script" },
  { page: DOCS, name: "drawer from the bottom", tap: "[commandfor=share]", watch: "#share", close: "script" },
  { page: DOCS, name: "menu", tap: "[data-demo] [popovertarget]:has(+ .menu)", watch: "[data-demo] .menu", close: "script", jumps: MENU },
  { page: DOCS, name: "toast", tap: "[data-demo] [popovertarget]:has(+ .toast)", watch: "[data-demo] .toast", close: "script" },
  { page: "/", name: "site menu", tap: "[popovertarget=site-menu]", watch: "#site-menu", close: "script", jumps: MENU },
  { page: "/", name: "theme menu", tap: "[popovertarget=themes]", watch: "#themes", close: "script", jumps: MENU },
  {
    page: "/",
    name: "homepage tabs",
    tap: ".tabs > label:nth-of-type(2)",
    watch: ".tabs, .tabs > label",
    part: "::before",
    close: "never",
  },
  { page: "/", name: "homepage questions", tap: "details.accordion:nth-of-type(2) summary", watch: "details.accordion:nth-of-type(2)" },
  { page: "/play/", name: "playground tabs", tap: "#tab-css", watch: "[data-tab-pill]", close: "never" },
  { page: "/examples/", name: "show the code", tap: "details:not(.accordion) summary", watch: "details:not(.accordion)" },
  { page: "/docs/fold/", name: "list of all pages", tap: "details:not(.accordion) summary", watch: "details:not(.accordion)" },
  { page: "/docs/fold/", name: "fold", tap: "[data-fold]", watch: ".fold" },
];

/** Counts how many different pictures an element goes through after something happens. */
async function frames(page: Page, move: Move, act: () => Promise<void>): Promise<number> {
  await page.evaluate(
    ([watch, part, ms, speed]) => {
      const seen = new Set<string>();
      Object.assign(window, { seenFrames: seen });
      const elements = [...document.querySelectorAll(watch as string)];
      const start = performance.now();
      const look = () => {
        for (const animation of document.getAnimations()) if (animation.playbackRate === 1) animation.playbackRate = speed as number;
        seen.add(
          elements
            .map((element) => {
              const style = getComputedStyle(element, part as string | undefined);
              const { left, top, width, height } = element.getBoundingClientRect();
              // Nothing counts while it cannot be seen, or an invisible exit would pass for a smooth one.
              if (style.display === "none" || style.visibility === "hidden") return "gone";
              return [style.opacity, style.translate, style.scale, part && style.left, ...[left, top, width, height].map(Math.round)].join(
                " ",
              );
            })
            .join("|"),
        );
        if (performance.now() - start < (ms as number)) requestAnimationFrame(look);
      };
      look();
    },
    [move.watch, move.part, RECORD_MS, SPEED],
  );
  await act();
  await page.waitForTimeout(RECORD_MS + 50);
  return page.evaluate(() => (window as unknown as { seenFrames: Set<string> }).seenFrames.size);
}

/** Scrolling and entrances move things too, and would pass for the motion being tested. */
const untilStill = (page: Page, watch: string) =>
  page.evaluate(async (selector) => {
    const place = () =>
      [...document.querySelectorAll(selector)].map((element) => JSON.stringify(element.getBoundingClientRect())).join() + scrollY;
    const giveUp = performance.now() + 4000;
    for (let before = "", still = 0; still < 12 && performance.now() < giveUp; ) {
      const now = place();
      still = now === before ? still + 1 : 0;
      before = now;
      await new Promise(requestAnimationFrame);
    }
  }, watch);

const closeAll = (page: Page, watch: string) =>
  page.evaluate((selector) => {
    const element = document.querySelector<HTMLElement>(selector);
    if (element instanceof HTMLDialogElement) element.close();
    else element?.hidePopover();
  }, watch);

async function record(page: Page, engine: Engine, move: Move): Promise<string[]> {
  const problems: string[] = [];
  const button = page.locator(move.tap).first();
  await button.scrollIntoViewIfNeeded();
  await untilStill(page, move.watch);
  const judge = (when: "opening" | "closing", count: number) => {
    const isKnown = move.jumps?.engine === engine && move.jumps.when === when;
    if (count < SMOOTH && !isKnown) problems.push(`${engine}: ${move.name} jumps when ${when} (${count} frames)`);
    if (count >= SMOOTH && isKnown)
      problems.push(`${engine}: ${move.name} is smooth when ${when} now, so take it off the list of known jumps`);
  };
  judge("opening", await frames(page, move, () => button.tap()));
  if (move.close === "never") return problems;
  judge("closing", await frames(page, move, () => (move.close === "script" ? closeAll(page, move.watch) : button.tap())));
  return problems;
}

/** Everything that opens, closes or slides has to do it in steps small enough to look smooth. */
export async function checkMotion(phone: Phone): Promise<string[]> {
  const pages = [...new Set(MOVES.map(({ page }) => page))];
  const found = await Promise.all(
    pages.map((path) =>
      visit(phone, path, async (page) => {
        await page.waitForTimeout(800);
        const list: string[] = [];
        for (const move of MOVES.filter(({ page: on }) => on === path)) {
          list.push(
            ...(await record(page, phone.engine, move).catch((error: Error) => [
              `${phone.engine}: ${move.name} could not be tested. ${error.message.split("\n")[0]}`,
            ])),
          );
        }
        return list;
      }),
    ),
  );
  return found.flat();
}
