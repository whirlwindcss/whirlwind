import type { Page } from "playwright";
import { type Phone, visit } from "./browsers.ts";

/** How far above and below its middle a finger still has to hit a checkbox. Slightly under half of 44. */
const REACH = 20;

/** The error under a field has to come and go with what is typed, not only be in the CSS. */
async function checkErrors(page: Page): Promise<string[]> {
  const problems: string[] = [];
  const email = page.locator("[data-demo] .field input[type=email]");
  const error = page.locator("[data-demo] .field:has(input[type=email]) > [data-error]");
  const expectError = async (isWanted: boolean, when: string) => {
    if ((await error.isVisible()) !== isWanted) problems.push(`the error of a field ${isWanted ? "is missing" : "shows"} ${when}`);
  };
  await expectError(false, "before anyone types");
  await error.evaluate((element) => element.classList.add("flex"));
  await expectError(false, "before anyone types, when it has a layout class");
  await email.fill("nope");
  // Asked for in the same breath, so a slow computer cannot find the motion over already.
  const isMoving = await error.evaluate((element) => {
    (document.activeElement as HTMLElement).blur();
    return element.getAnimations().length > 0;
  });
  if (!isMoving) problems.push("the error of a field jumps in");
  await expectError(true, "after a wrong value");
  if ((await error.evaluate((element) => getComputedStyle(element).display)) !== "flex")
    problems.push("the error of a field loses its layout class");
  await email.fill("you@example.com");
  await email.blur();
  await expectError(false, "after a right value");
  await error.evaluate((element) => element.parentElement?.setAttribute("aria-invalid", "true"));
  await expectError(true, "when the field itself is marked as wrong");
  return problems;
}

/** Each checkbox and radio has to catch a finger just above and below it, and not one meant for its neighbor. */
const checkReach = (page: Page): Promise<string[]> =>
  page.evaluate((reach) => {
    const problems: string[] = [];
    for (const input of document.querySelectorAll<HTMLInputElement>("[data-demo] :is(.checkbox, .radio)")) {
      input.scrollIntoView({ block: "center", behavior: "instant" });
      const { left, top, width, height } = input.getBoundingClientRect();
      const hits = [-reach, reach].map((away) => document.elementFromPoint(left + width / 2, top + height / 2 + away));
      if (hits.some((hit) => hit !== input && hit !== input.labels?.[0]))
        problems.push(`a finger misses "${input.labels?.[0]?.textContent?.trim()}"`);
    }
    return problems;
  }, REACH);

export async function checkForms(phone: Phone): Promise<string[]> {
  const problems = await visit(phone, "/docs/components/", async (page) => [...(await checkReach(page)), ...(await checkErrors(page))]);
  return problems.map((problem) => `${phone.engine}: ${problem}`);
}
