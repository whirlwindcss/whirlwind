import { type Compiler, compile } from "../../../../packages/core/src/compile";
import { extractCandidates } from "../../../../packages/core/src/extract";
import { definedClasses, lint, type Problem } from "../../../../packages/core/src/lint/index";
import { EXAMPLES } from "../play-examples";
import { createEditor } from "./editor";
import { pack, unpack, type Work } from "./play-link";

const SETUP = '@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes all;\n';
const PAGE = "min-h-screen bg-page p-6 font-sans text-ink antialiased sm:p-10";
/** Long enough to finish a word, short enough to feel live. */
const TYPING_MS = 120;
const COPIED_MS = 1500;

function need<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`The playground is missing ${selector}`);
  return found;
}

let timer: ReturnType<typeof setTimeout> | undefined;
const typed = () => {
  clearTimeout(timer);
  timer = setTimeout(() => update(), TYPING_MS);
};
const html = createEditor(need("[data-html]"), { label: "HTML", language: "html", onChange: typed });
const css = createEditor(need("[data-css]"), { label: "CSS", language: "css", onChange: typed });
const out = createEditor(need("[data-out]"), { label: "The CSS Whirlwind wrote", language: "css", isReadOnly: true });
const copy = need<HTMLButtonElement>("[data-copy-code] button");
const notes = need<HTMLElement>("[data-notes]");
const frame = need<HTMLIFrameElement>("[data-preview]");
const theme = need<HTMLSelectElement>("[data-preview-theme]");
const example = need<HTMLSelectElement>("[data-example]");
const share = need<HTMLButtonElement>("[data-share]");

let compiler: Compiler | null = null;
let compiledFrom: string | null = null;

/** Only the rules for the classes used, without the theme and the reset. */
function utilitiesOf(text: string): string {
  const start = text.indexOf("@layer components {") === -1 ? text.indexOf("@layer utilities {") : text.indexOf("@layer components {");
  return start === -1 ? "" : text.slice(start).trim();
}

/** Writes into the preview. The sandbox never runs scripts, whoever wrote the HTML. */
function show(styles: string, isFresh: boolean): void {
  const page = frame.contentDocument;
  if (!page) return;
  let sheet = page.querySelector("style");
  if (!sheet) {
    sheet = page.createElement("style");
    page.head.append(sheet);
    page.addEventListener("click", stayHere);
  }
  sheet.textContent = styles;
  page.documentElement.lang = "en";
  page.documentElement.dataset.theme = theme.value;
  page.body.className = PAGE;
  if (isFresh || page.body.dataset.source !== html.read()) {
    page.body.innerHTML = html.read();
    page.body.dataset.source = html.read();
  }
}

/** A link would take the preview away from the code beside it. */
function stayHere(event: Event): void {
  const link = (event.target as Element | null)?.closest?.("a[href]");
  if (link && !link.getAttribute("href")?.startsWith("#")) event.preventDefault();
}

function update(isFresh = false): void {
  const messages: string[] = [];
  if (compiledFrom !== css.read()) {
    try {
      compiler = compile(SETUP + css.read());
      compiledFrom = css.read();
    } catch (error) {
      messages.push(error instanceof Error ? error.message : String(error));
    }
  }
  if (compiler) {
    offerThemes(compiler.themes.names);
    const written = compiler.build([...extractCandidates(html.read()), ...PAGE.split(" ")]);
    out.write(utilitiesOf(compiler.build(extractCandidates(html.read()))) || "/* Nothing yet. Add a class to the HTML. */");
    show(written, isFresh);
  }
  const problems = compiler && messages.length === 0 ? advice(compiler) : [];
  html.mark(problems);
  messages.push(...problems.map(({ line, message }) => `Line ${line}. ${message}`));
  prepareCopy();
  notes.replaceChildren(
    ...messages.map((message) => {
      const line = document.createElement("p");
      line.textContent = message;
      return line;
    }),
  );
}

/** Themes written in the CSS tab join ours in the list. */
function offerThemes(names: string[]): void {
  const listed = [...theme.options].map(({ value }) => value);
  if (names.length === listed.length && names.every((name) => listed.includes(name))) return;
  const chosen = theme.value;
  theme.replaceChildren(...names.map((name) => new Option(`Theme: ${name}`, name)));
  theme.value = names.includes(chosen) ? chosen : names[0];
}

/** What `whirlwind check` would say about the HTML. */
function advice(current: Compiler): Problem[] {
  const own = definedClasses(css.read());
  return lint(html.read(), current, (name) => own.has(name));
}

/** The copy button, from site.js, copies whatever tab is open. */
function prepareCopy(): void {
  const open = [html, css, out].find((_, index) => !document.querySelectorAll<HTMLElement>('[role="tabpanel"]')[index].hidden);
  copy.dataset.copy = open?.read() || " ";
}

function load(work: Work): void {
  html.write(work.html.trimEnd());
  css.write(work.css);
  clearTimeout(timer);
  update(true);
  // Only now are the themes in its CSS known.
  if (theme.value === work.theme || ![...theme.options].some((option) => option.value === work.theme)) return;
  theme.value = work.theme;
  update();
}

function startTabs(): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const pick = (tab: HTMLButtonElement) => {
    for (const other of tabs) {
      const isPicked = other === tab;
      other.setAttribute("aria-selected", String(isPicked));
      other.tabIndex = isPicked ? 0 : -1;
      need<HTMLElement>(`#${other.getAttribute("aria-controls")}`).hidden = !isPicked;
    }
    prepareCopy();
  };
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => pick(tab));
    tab.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      const next = step && tabs[(index + step + tabs.length) % tabs.length];
      if (!next) return;
      event.preventDefault();
      pick(next);
      next.focus();
    });
  }
}

function startShare(): void {
  const label = share.textContent;
  let timer: ReturnType<typeof setTimeout> | undefined;
  share.addEventListener("click", async () => {
    clearTimeout(timer);
    try {
      const link = pack({ html: html.read(), css: css.read(), theme: theme.value }).then((hash) => {
        history.replaceState(null, "", `#${hash}`);
        return new Blob([location.href], { type: "text/plain" });
      });
      // Safari only allows the write inside the click itself, so it gets a promise.
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": link })]);
      share.textContent = "Copied";
    } catch {
      share.textContent = "Copy failed";
    }
    timer = setTimeout(() => {
      share.textContent = label;
    }, COPIED_MS);
  });
}

async function start(): Promise<void> {
  const saved = document.documentElement.dataset.theme;
  theme.value = saved ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const first = { ...EXAMPLES[0], theme: theme.value };
  const shared = location.hash.length > 1 ? await unpack(location.hash) : null;
  load(shared ?? first);
  if (location.hash.length > 1 && !shared) notes.textContent = "That link is damaged, so here is an example.";

  theme.addEventListener("change", () => update());
  example.addEventListener("change", () => load({ ...EXAMPLES[Number(example.value)], theme: theme.value }));
  need("[data-rerun]").addEventListener("click", () => update(true));
  window.addEventListener("hashchange", async () => {
    const work = await unpack(location.hash);
    if (work) load(work);
  });
  startTabs();
  startShare();
}

start();
