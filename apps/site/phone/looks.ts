import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright";
import { type Phone, visit } from "./browsers.ts";

export const PICTURES = join(import.meta.dirname, "../../../.tmp/phone");
/** How much of a small square may differ between the two browsers. Rounding at the edges stays well under it. */
const ALLOWED = 0.08;
/** Open things show a little of the page behind their corners, and that part does differ. */
const ALLOWED_OPEN = 0.12;
const DENSITY = 4;
/** Text is drawn a little differently everywhere, so only the shapes are compared. */
const SHAPES_ONLY = `[data-demo] *:not(svg, svg *) { color: transparent !important; caret-color: transparent !important; }
[data-demo] ::placeholder, [data-demo] ::file-selector-button { color: transparent !important; }
[data-demo] *, [data-demo] *::before, [data-demo] *::after { animation: none !important; }`;

async function pictures(phone: Phone): Promise<{ shapes: Buffer[]; real: Buffer[]; closed: number }> {
  return visit(
    phone,
    "/docs/components/",
    async (page) => {
      const demos = page.locator("[data-demo]");
      const take = async () => {
        const list: Buffer[] = [];
        for (let i = 0; i < (await demos.count()); i++) list.push(await demos.nth(i).screenshot({ animations: "disabled" }));
        return list;
      };
      const takeOpen = async () => {
        const list: Buffer[] = [];
        const layers = page.locator("[data-demo] :is(dialog, [popover])");
        for (let i = 0; i < (await layers.count()); i++) {
          const layer = layers.nth(i);
          await layer.evaluate((element: HTMLElement) =>
            element instanceof HTMLDialogElement ? element.showModal() : element.showPopover(),
          );
          await page.waitForTimeout(400);
          list.push(await layer.screenshot({ animations: "disabled" }));
          await layer.evaluate((element: HTMLElement) => (element instanceof HTMLDialogElement ? element.close() : element.hidePopover()));
        }
        return list;
      };
      const real = [...(await take()), ...(await takeOpen())];
      await page.addStyleTag({ content: SHAPES_ONLY });
      return { closed: await demos.count(), real, shapes: [...(await take()), ...(await takeOpen())] };
    },
    { deviceScaleFactor: DENSITY },
  );
}

/** The worst square in two pictures, as the part of it that differs. Allows each to sit a pixel off the other. */
const worst = (page: Page, one: Buffer, other: Buffer) =>
  page.evaluate(
    async ([a, b, density]) => {
      const read = async (source: string) => {
        const image = new Image();
        image.src = `data:image/png;base64,${source}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        return { width: image.width, height: image.height, data: context.getImageData(0, 0, image.width, image.height).data };
      };
      const [left, right] = await Promise.all([read(a as string), read(b as string)]);
      const width = Math.min(left.width, right.width);
      const height = Math.min(left.height, right.height);
      const step = density as number;
      const differs = (x: number, y: number, dx: number, dy: number) => {
        const i = (y * left.width + x) * 4;
        const j = ((y + dy) * right.width + x + dx) * 4;
        return (
          Math.abs(left.data[i] - right.data[j]) +
            Math.abs(left.data[i + 1] - right.data[j + 1]) +
            Math.abs(left.data[i + 2] - right.data[j + 2]) >
          90
        );
      };
      const size = 16 * step;
      // Both may round the same edge to a different part of a pixel, so try every small nudge, nearest first.
      const reach = Array.from({ length: step * 2 + 1 }, (_, i) => i - step);
      const nudges = reach.flatMap((dx) => reach.map((dy) => [dx, dy])).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
      let most = { part: 0, x: 0, y: 0 };
      for (let top = step; top + size < height - step; top += size / 2) {
        for (let start = step; start + size < width - step; start += size / 2) {
          let best = 1;
          for (const [dx, dy] of nudges) {
            let count = 0;
            for (let y = top; y < top + size; y += 2) for (let x = start; x < start + size; x += 2) if (differs(x, y, dx, dy)) count++;
            best = Math.min(best, count / (size / 2) ** 2);
            if (best === 0) break;
          }
          if (best > most.part) most = { part: best, x: Math.round(start / step), y: Math.round(top / step) };
        }
      }
      return most;
    },
    [one.toString("base64"), other.toString("base64"), DENSITY] as const,
  );

async function saveSheet(page: Page, safari: Buffer[], chrome: Buffer[]): Promise<void> {
  const image = (picture: Buffer) => `<img src="data:image/png;base64,${picture.toString("base64")}">`;
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.setContent(`<style>body{margin:0;padding:12px;font:14px sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-items:start}div{display:grid;grid-template-columns:1fr 1fr;gap:6px}img{width:100%;border:1px solid #ccc}</style>
${safari.map((picture, i) => `<section>${i + 1}. Safari, then Chrome<div>${image(picture)}${image(chrome[i])}</div></section>`).join("")}`);
  await mkdir(PICTURES, { recursive: true });
  await writeFile(join(PICTURES, "components.png"), await page.screenshot({ fullPage: true }));
}

/** Every component drawn by both browsers. A shape that only one of them gets wrong shows up as a difference. */
export async function checkLooks([safari, chrome]: Phone[]): Promise<string[]> {
  const [one, other] = await Promise.all([pictures(safari), pictures(chrome)]);
  return visit(chrome, "/404.html", async (page) => {
    await saveSheet(page, one.real, other.real);
    const problems: string[] = [];
    if (one.shapes.length !== other.shapes.length) problems.push("The two browsers show a different number of components.");
    for (const [i, shape] of one.shapes.entries()) {
      const { part, x, y } = await worst(page, shape, other.shapes[i]);
      if (part > (i < one.closed ? ALLOWED : ALLOWED_OPEN))
        problems.push(`safari: picture ${i + 1} is drawn differently near ${x}, ${y} (${Math.round(part * 100)}%)`);
    }
    return problems;
  });
}
