import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { BrowserContextOptions } from "playwright";
import { type Engine, type Phone, visit } from "./browsers.ts";

/** A finger covers about 44 pixels. Slightly less still works. */
const FINGER = 40;
const AT_ONCE = 6;
/** Safari gets every size. Chrome only the usual one, to save time. */
const SHAPES: { name: string; engines: Engine[]; options: BrowserContextOptions }[] = [
  { name: "", engines: ["safari", "chrome"], options: {} },
  { name: " on the smallest iPhone", engines: ["safari"], options: { viewport: { width: 320, height: 568 } } },
  { name: " held sideways in the dark", engines: ["safari"], options: { viewport: { width: 844, height: 390 }, colorScheme: "dark" } },
];

async function paths(): Promise<string[]> {
  const files = await readdir(join(import.meta.dirname, "../dist"), { recursive: true });
  return files
    .filter((file) => /(^|[\\/])index\.html$/.test(file))
    .map((file) => `/${file.replaceAll("\\", "/").replace(/index\.html$/, "")}`);
}

/** Problems that need no opinion: scripts that fail, pages wider than the phone, and things too small to tap. */
async function checkPage(phone: Phone, path: string, { name, options }: (typeof SHAPES)[number]): Promise<string[]> {
  const context = `${phone.engine}: ${path}${name}`;
  return visit(
    phone,
    "/404.html",
    async (page) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(`${context} has a script error. ${error.message}`));
      const response = await page.goto(phone.url + path);
      if (!response?.ok()) return [`${context} does not load`];
      await page.waitForTimeout(300);
      const found = await page.evaluate((finger) => {
        const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        const name = (element: Element) =>
          (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 30) || element.tagName;
        const list: string[] = [];
        const wide = document.documentElement.scrollWidth - innerWidth;
        if (wide > 0) list.push(`is ${wide} pixels wider than the phone`);
        for (const field of document.querySelectorAll(
          "input:not([type=checkbox], [type=radio], [type=range], [type=color]), select, textarea, [contenteditable=true]",
        ))
          if (seen(field) && Number.parseFloat(getComputedStyle(field).fontSize) < 16)
            list.push(`zooms in when you tap "${name(field)}", because its text is under 16 pixels`);
        for (const button of document.querySelectorAll("[data-demo] :is(button, select, summary), header :is(a, button)")) {
          const { height } = button.getBoundingClientRect();
          if (seen(button) && height > 0 && height < finger)
            list.push(`has a small target, "${name(button)}" (${Math.round(height)} pixels high)`);
        }
        // Something closed must never catch a tap or the Tab key.
        for (const closed of document.querySelectorAll<HTMLElement>("dialog:not([open]), [popover]:not(:popover-open)"))
          if (seen(closed)) list.push(`shows something that is closed, #${closed.id}`);
        return list;
      }, FINGER);
      return [...problems, ...found.map((problem) => `${context} ${problem}`)];
    },
    options,
  );
}

/** The keyboard and screen readers have to end up inside a dialog when it opens. */
const checkFocus = (phone: Phone): Promise<string[]> =>
  visit(phone, "/docs/components/", async (page) => {
    const lost = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLDialogElement>("[data-demo] dialog")]
        .filter((dialog) => {
          dialog.showModal();
          const isInside = dialog.contains(document.activeElement);
          dialog.close();
          return !isInside;
        })
        .map(({ id }) => id),
    );
    return lost.map((id) => `${phone.engine}: opening #${id} leaves the keyboard outside it`);
  });

/** A menu or tooltip that turns around at the edge of the window has to look the same as before. */
const checkFlips = (phone: Phone): Promise<string[]> =>
  visit(phone, "/docs/components/", async (page) => {
    const found = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      const menu = document.querySelector<HTMLElement>("[data-demo] .menu[popover]");
      const button = document.querySelector<HTMLElement>(`[popovertarget="${menu?.id}"]`);
      const tooltip = document.querySelector<HTMLElement>("[data-demo] .tooltip");
      const text = tooltip?.querySelector<HTMLElement>("[role=tooltip]");
      if (!menu || !button || !tooltip || !text) return ["has no menu or tooltip to turn around"];
      document.body.append(button, menu, tooltip);
      const look = async (host: HTMLElement, layer: HTMLElement, place: string) => {
        host.style.cssText = `position: fixed; ${place}`;
        if (layer === menu) button.click();
        await frame();
        await frame();
        const { borderTopWidth, borderTopStyle, boxShadow, positionArea } = getComputedStyle(layer) as CSSStyleDeclaration & {
          positionArea: string;
        };
        if (layer === menu) menu.hidePopover();
        return { drawn: `border ${borderTopWidth} ${borderTopStyle}, shadow ${boxShadow}`, positionArea };
      };
      const list: string[] = [];
      for (const [name, host, layer, room, edge] of [
        ["menu", button, menu, "top: 60px; left: 10px", "bottom: 0; right: 0"],
        ["tooltip", tooltip, text, "top: 300px; left: 150px", "top: 0; left: 150px"],
      ] as const) {
        const before = await look(host, layer, room);
        const after = await look(host, layer, edge);
        if (before.positionArea === after.positionArea) list.push(`a ${name} does not turn around at the edge`);
        if (before.drawn !== after.drawn) list.push(`a ${name} that turns around changes from ${before.drawn} to ${after.drawn}`);
      }
      return list;
    });
    return found.map((problem) => `${phone.engine}: ${problem}`);
  });

export async function checkUse(phone: Phone): Promise<string[]> {
  const all = await paths();
  const queue = SHAPES.filter(({ engines }) => engines.includes(phone.engine)).flatMap((shape) => all.map((path) => ({ path, shape })));
  if (queue.length === 0) return ["There are no pages. Build the site first."];
  const problems = (await Promise.all([checkFocus(phone), checkFlips(phone)])).flat();
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) problems.push(...(await checkPage(phone, next.path, next.shape)));
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return problems;
}
