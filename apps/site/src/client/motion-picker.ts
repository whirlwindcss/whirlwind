/** Longer than the slowest exit, plus a beat, so leaving and arriving read as two moves. */
const GONE_MS = 320;

/** The enter and exit demo: each button gives the card its classes, then closes and opens it. */
export function startMotionPickers(): void {
  for (const picker of document.querySelectorAll<HTMLElement>("[data-motion-picker]")) {
    const card = picker.querySelector<HTMLElement>("[data-card]");
    const shown = picker.querySelector<HTMLElement>("[data-class]");
    const copy = picker.querySelector<HTMLElement>("[data-copy]");
    const options = [...picker.querySelectorAll<HTMLButtonElement>("[data-motion]")];
    if (!card || !shown || !copy) continue;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current = shown.textContent ?? "";

    for (const option of options) {
      option.addEventListener("click", () => {
        clearTimeout(timer);
        const next = option.dataset.motion ?? "";
        card.classList.remove(...current.split(" "));
        card.classList.add(...next.split(" "));
        current = next;
        shown.textContent = next;
        copy.dataset.copy = next;
        for (const other of options) other.setAttribute("aria-pressed", String(other === option));
        card.hidden = true;
        timer = setTimeout(() => {
          card.hidden = false;
        }, GONE_MS);
      });
    }
  }
}
