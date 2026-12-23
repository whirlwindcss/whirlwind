import type { Page } from "playwright";
import { type Engine, type Phone, visit } from "./browsers.ts";

/** Each animation is stopped at this many points, so the speed of the computer makes no difference. */
const STEPS = 10;
/** Fewer different pictures than this is a jump. */
const SMOOTH = 5;
const DESKTOP = { width: 1280, height: 800 };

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
  /** Only there on a wide screen. */
  isWide?: boolean;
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
  {
    page: DOCS,
    name: "checkbox",
    tap: "[data-demo] label:nth-of-type(2) > .checkbox",
    watch: "[data-demo] label:nth-of-type(2) > .checkbox",
    part: "::before",
  },
  {
    page: DOCS,
    name: "radio",
    tap: "[data-demo] label:nth-of-type(2) > .radio",
    watch: "[data-demo] label:nth-of-type(2) > .radio",
    part: "::before",
    close: "never",
  },
  { page: DOCS, name: "dialog", tap: "[commandfor=confirm]", watch: "#confirm", close: "script" },
  { page: DOCS, name: "drawer", tap: "[commandfor=cart]", watch: "#cart", close: "script" },
  { page: DOCS, name: "drawer from the bottom", tap: "[commandfor=share]", watch: "#share", close: "script" },
  { page: DOCS, name: "menu", tap: "[data-demo] [popovertarget]:has(+ .menu)", watch: "[data-demo] .menu", close: "script", jumps: MENU },
  { page: DOCS, name: "toast", tap: "[data-demo] [popovertarget]:has(+ .toast)", watch: "[data-demo] .toast", close: "script" },
  { page: "/", name: "site menu", tap: "[popovertarget=site-menu]", watch: "#site-menu", close: "script", jumps: MENU },
  { page: "/", name: "theme menu", tap: "[popovertarget=themes]", watch: "#themes", close: "script", jumps: MENU },
  {
    page: "/",
    name: "goodies menu",
    tap: "[popovertarget=goodies]",
    watch: "#goodies",
    close: "script",
    isWide: true,
    jumps: MENU,
  },
  { page: "/", name: "homepage task menu", tap: "[popovertarget=home-front]", watch: "#home-front", close: "script", jumps: MENU },
  { page: "/", name: "homepage new task", tap: "[commandfor=home-new-task]", watch: "#home-new-task", close: "script" },
  {
    page: "/",
    name: "homepage tabs",
    tap: ".tabs > label:nth-of-type(2)",
    watch: ".tabs, .tabs > label",
    part: "::before",
    close: "never",
  },
  { page: "/play/", name: "playground tabs", tap: "#tab-css", watch: "[data-tab-pill]", close: "never" },
  { page: "/examples/", name: "show the code", tap: "details:not(.accordion) summary", watch: "details:not(.accordion)" },
  { page: "/docs/fold/", name: "list of all pages", tap: "details:not(.accordion) summary", watch: "details:not(.accordion)" },
  { page: "/docs/fold/", name: "fold", tap: "[data-fold]", watch: ".fold" },
];

/** Counts how many different pictures an element goes through on its way from one state to the other. */
const pictures = (page: Page, move: Move, isClosing: boolean): Promise<number> =>
  page.evaluate(
    async ([tap, watch, part, how, steps]) => {
      const elements = [...document.querySelectorAll(watch as string)];
      const look = () =>
        elements
          .map((element) => {
            const style = getComputedStyle(element, part as string | undefined);
            const { left, top, width, height } = element.getBoundingClientRect();
            // Nothing counts while it cannot be seen, or an invisible exit would pass for a smooth one.
            if (style.display === "none" || style.visibility === "hidden") return "gone";
            return [
              style.opacity,
              style.translate,
              style.scale,
              part && `${style.left} ${style.backgroundSize}`,
              ...[left, top, width, height].map(Math.round),
            ].join(" ");
          })
          .join("|");
      const seen = new Set([look()]);
      const running = new Set(document.getAnimations());
      const [first] = elements;
      if (how !== "script") document.querySelector<HTMLElement>(tap as string)?.click();
      else if (first instanceof HTMLDialogElement) first.close();
      else (first as HTMLElement).hidePopover();
      // Asked for in the same breath, so none of them can be over already.
      const started = document.getAnimations().filter((animation) => !running.has(animation) && animation.timeline === document.timeline);
      for (const animation of started) animation.pause();
      const end = Math.max(0, ...started.map((animation) => Number(animation.effect?.getComputedTiming().endTime)).filter(Number.isFinite));
      for (let step = 0; step <= (steps as number); step++) {
        for (const animation of started) animation.currentTime = (end * step) / (steps as number);
        seen.add(look());
      }
      for (const animation of started) if (Number.isFinite(Number(animation.effect?.getComputedTiming().endTime))) animation.finish();
      seen.add(look());
      // Chrome keeps the animation of a <details> to itself, so that one is watched as it plays.
      if (seen.size === 1) {
        for (const start = performance.now(); performance.now() - start < 600; await new Promise(requestAnimationFrame)) seen.add(look());
      }
      return seen.size;
    },
    [move.tap, move.watch, move.part, isClosing ? move.close : "tap", STEPS],
  );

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

async function record(page: Page, engine: Engine, move: Move): Promise<string[]> {
  const problems: string[] = [];
  const button = page.locator(move.tap).first();
  await button.scrollIntoViewIfNeeded();
  await untilStill(page, move.watch);
  // Fails when something covers it or it cannot be tapped.
  await button.tap({ trial: true });
  const judge = (when: "opening" | "closing", count: number) => {
    const isKnown = move.jumps?.engine === engine && move.jumps.when === when;
    if (count < SMOOTH && !isKnown) problems.push(`${engine}: ${move.name} jumps when ${when} (${count} pictures)`);
    if (count >= SMOOTH && isKnown)
      problems.push(`${engine}: ${move.name} is smooth when ${when} now, so take it off the list of known jumps`);
  };
  judge("opening", await pictures(page, move, false));
  if (move.close === "never") return problems;
  await untilStill(page, move.watch);
  judge("closing", await pictures(page, move, true));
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
        const phoneSize = page.viewportSize() ?? DESKTOP;
        for (const move of MOVES.filter(({ page: on }) => on === path)) {
          await page.setViewportSize(move.isWide ? DESKTOP : phoneSize);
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
