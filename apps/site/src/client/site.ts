import { replay } from "./replay";
import { startSearch } from "./search";
import { startThemeMenu } from "./theme";
import { startTuners } from "./tuner";

const COPIED_MS = 1500;

function startCopyButtons(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy], [data-copy-page]")) {
    const swap = button.querySelector("[data-swap]");
    const label = button.getAttribute("aria-label");
    let timer: ReturnType<typeof setTimeout> | undefined;

    const read = async (): Promise<string> => {
      if (button.dataset.copyPage) {
        const response = await fetch(button.dataset.copyPage);
        if (!response.ok) throw new Error(`${button.dataset.copyPage}: ${response.status}`);
        return response.text();
      }
      return button.dataset.copy || (button.closest("[data-code]")?.querySelector("pre")?.textContent ?? "");
    };

    button.addEventListener("click", async () => {
      clearTimeout(timer);
      try {
        // Safari only allows the write inside the click itself, so it gets a promise for text that is still loading.
        const text = read().then((value) => new Blob([value.trim()], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
        swap?.setAttribute("data-on", "copied");
        if (label) button.setAttribute("aria-label", "Copied");
      } catch {
        swap?.setAttribute("data-on", "failed");
        button.setAttribute("aria-label", "Copy failed");
      }
      timer = setTimeout(() => {
        swap?.removeAttribute("data-on");
        if (label) button.setAttribute("aria-label", label);
        else button.removeAttribute("aria-label");
      }, COPIED_MS);
    });
  }
}

/** Buttons that show and hide an element through `hidden`, which exit-* classes animate. */
function startToggles(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-toggle]")) {
    const target = document.getElementById(button.dataset.toggle ?? "");
    target?.addEventListener("click", (event) => {
      if ((event.target as HTMLElement).closest("[data-dismiss]")) {
        button.click();
        button.focus({ preventScroll: true });
      }
    });
    button.addEventListener("click", () => {
      if (!target) return;
      target.hidden = !target.hidden;
      button.setAttribute("aria-expanded", String(!target.hidden));
    });
  }
}

function startReplays(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-replay]")) {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.replay ?? "");
      if (target) replay(target);
    });
  }
}

/** Buttons that are on or off. Their looks follow aria-pressed. */
function startPressed(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-press]")) {
    button.addEventListener("click", () => {
      button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
    });
  }
}

/** Shows the shortcut this keyboard has. */
function startShortcutLabels(): void {
  if (!/mac|iphone|ipad/i.test(navigator.platform)) return;
  for (const key of document.querySelectorAll("[data-mod]")) key.textContent = "⌘K";
}

startCopyButtons();
startToggles();
startReplays();
startPressed();
startThemeMenu();
startShortcutLabels();
startTuners();
startSearch();
