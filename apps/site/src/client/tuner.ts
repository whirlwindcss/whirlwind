import { springEasing } from "../../../../packages/core/src/motion/spring";
import { curvePath } from "../curve";

/** Bounce and duration sliders that draw the curve, play it, and write the class. */
export function startTuners(): void {
  for (const tuner of document.querySelectorAll<HTMLElement>("[data-tuner]")) {
    const get = <T extends Element>(name: string) => tuner.querySelector<T>(`[data-${name}]`);
    const bounce = get<HTMLInputElement>("bounce");
    const duration = get<HTMLInputElement>("duration");
    const path = get<SVGPathElement>("path");
    const ball = get<HTMLElement>("ball");
    const output = get<HTMLElement>("class");
    const copy = tuner.querySelector<HTMLButtonElement>("[data-copy]");
    const play = get<HTMLButtonElement>("play");
    if (!bounce || !duration || !path || !ball || !output || !copy || !play) continue;

    const run = () => ball.toggleAttribute("data-on");
    const update = () => {
      const value = `spring-[${Number(bounce.value)},${duration.value}ms]`;
      output.textContent = value;
      copy.dataset.copy = value;
      path.setAttribute("d", curvePath(Number(bounce.value)));
      ball.style.transitionTimingFunction = springEasing(Number(bounce.value));
      ball.style.transitionDuration = matchMedia("(prefers-reduced-motion: reduce)").matches ? "0s" : `${duration.value}ms`;
      for (const input of [bounce, duration]) {
        const label = tuner.querySelector(`[data-value="${input.id}"]`);
        if (label) label.textContent = input === bounce ? input.value : `${input.value}ms`;
      }
    };
    for (const input of [bounce, duration]) {
      input.addEventListener("input", update);
      input.addEventListener("change", run);
    }
    play.addEventListener("click", run);
    update();
  }
}
