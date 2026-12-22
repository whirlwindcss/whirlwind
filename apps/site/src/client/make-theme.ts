import {
  colorCode,
  contrastNote,
  fromHash,
  leastContrast,
  makeTheme,
  type Options,
  previewValues,
  readColor,
  toHash,
  toName,
} from "../theme-maker";
import { pack } from "./play-link";

const COPIED_MS = 1500;
/** Shown in the playground, where the theme can be tried on anything. */
const SAMPLE = `<article class="card mx-auto max-w-sm enter-fade enter-rise">
  <h1 class="text-lg font-semibold">Your theme</h1>
  <p class="mt-1 text-muted">Change the colors in the CSS tab.</p>
  <button class="btn btn-primary mt-5">Looks good</button>
</article>
`;

function need<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(`[data-theme-maker] ${selector}`);
  if (!found) throw new Error(`The theme page is missing ${selector}`);
  return found;
}

const form = need<HTMLFormElement>("form");
const text = { color: need<HTMLInputElement>("[data-color]"), accent: need<HTMLInputElement>("[data-accent]") };
const picker = { color: need<HTMLInputElement>("[data-color-picker]"), accent: need<HTMLInputElement>("[data-accent-picker]") };
const hasAccent = need<HTMLInputElement>("[data-has-accent]");
const name = need<HTMLInputElement>("[data-name]");
const playLink = need<HTMLAnchorElement>("[data-play-link]");
const copyLink = need<HTMLButtonElement>("[data-link]");

let current = fromHash(location.hash);

/** Any color as the browser shows it, in the form a color picker takes. */
function toHex(color: string): string {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return "#000000";
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

function show(): void {
  const made = makeTheme(current);
  for (const scheme of ["light", "dark"] as const) {
    const { style } = need<HTMLElement>(`[data-preview="${scheme}"]`);
    for (const [key, value] of previewValues(current, made[scheme])) style.setProperty(key, value);
  }
  need("[data-css]").innerHTML = colorCode(made.css);
  need("[data-contrast]").textContent = contrastNote(leastContrast(made));
  history.replaceState(null, "", toHash(current));
  linkToPlayground(made.css);
}

let latest = 0;
async function linkToPlayground(css: string): Promise<void> {
  const turn = ++latest;
  // The playground has the import and every theme already.
  const own = css.slice(css.indexOf("@theme "));
  const theme = document.documentElement.dataset.theme === "dark" ? `${current.name}-dark` : current.name;
  const hash = await pack({ html: SAMPLE, css: `${own}\n`, theme });
  if (turn === latest) playLink.href = `/play/#${hash}`;
}

/** Puts the choices into the form, for a link or a surprise. */
function fill(options: Options): void {
  current = options;
  text.color.value = options.color;
  picker.color.value = toHex(options.color);
  hasAccent.checked = options.accent !== null;
  if (options.accent) {
    text.accent.value = options.accent;
    picker.accent.value = toHex(options.accent);
  }
  for (const key of ["tint", "corners", "pace"] as const) {
    const option = form.querySelector<HTMLInputElement>(`input[name="${key}"][value="${options[key]}"]`);
    if (option) option.checked = true;
  }
  name.value = options.name;
  read();
}

/** Takes the form as it is. A color that cannot be read keeps the last good one on show. */
function read(): void {
  need<HTMLElement>("[data-accent-row]").hidden = !hasAccent.checked;
  const color = readColor(text.color.value);
  const accent = hasAccent.checked ? readColor(text.accent.value) : null;
  const isBad = { color: color === null, accent: hasAccent.checked && accent === null };
  for (const key of ["color", "accent"] as const) text[key].setAttribute("aria-invalid", String(isBad[key]));
  need("[data-color-note]").textContent = isBad.color || isBad.accent ? "Use a solid color, like #4f46e5, rgb(), hsl() or oklch()." : "";
  const picked = new FormData(form);
  const choice = fromHash(new URLSearchParams([...picked].map(([key, value]) => [key, String(value)])).toString());
  current = {
    ...choice,
    color: color ?? current.color,
    accent: isBad.accent ? current.accent : accent,
    name: toName(name.value),
  };
  show();
}

for (const key of ["color", "accent"] as const) {
  picker[key].addEventListener("input", () => {
    text[key].value = picker[key].value;
  });
  text[key].addEventListener("input", () => {
    const color = readColor(text[key].value);
    if (color) picker[key].value = toHex(color);
  });
}
form.addEventListener("input", read);
form.addEventListener("submit", (event) => event.preventDefault());
name.addEventListener("change", () => {
  name.value = current.name;
});
window.addEventListener("hashchange", () => fill(fromHash(location.hash)));

need("[data-random]").addEventListener("click", () => {
  const hue = Math.random() * 360;
  const color = (l: number, c: number, h: number) => toHex(`oklch(${l} ${c} ${h % 360})`);
  const accent = Math.random() < 0.5 ? null : color(0.75, 0.15, hue + 120 + Math.random() * 120);
  fill({ ...current, color: color(0.45 + Math.random() * 0.15, 0.15 + Math.random() * 0.07, hue), accent });
});

let timer: ReturnType<typeof setTimeout> | undefined;
copyLink.addEventListener("click", async () => {
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(location.href);
    copyLink.textContent = "Copied";
  } catch {
    copyLink.textContent = "Copy failed";
  }
  timer = setTimeout(() => {
    copyLink.textContent = "Copy link";
  }, COPIED_MS);
});

fill(current);
