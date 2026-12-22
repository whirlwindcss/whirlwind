import { Marked } from "marked";
import { createHighlighter } from "shiki";
import { CODE } from "./code-colors";
import { componentSource } from "./component-source";
import { codePanel, demoBoard, esc } from "./ui";

const token = (foreground: string, ...scope: string[]) => ({ scope, settings: { foreground } });
const EDITOR_THEME = {
  name: "whirlwind",
  type: "dark" as const,
  colors: { "editor.background": "#1b1e2b", "editor.foreground": CODE.plain },
  settings: [
    token(CODE.quiet, "comment", "punctuation", "punctuation.definition.tag"),
    token(CODE.tag, "entity.name.tag", "keyword", "storage", "entity.name.function.shell", "entity.name.command"),
    token(CODE.text, "string", "punctuation.definition.string", "constant.other", "string.unquoted"),
    token(CODE.text, "entity.other.attribute-name.class", "constant.numeric", "keyword.other.unit"),
    token(CODE.property, "support.type.property-name", "variable.css", "variable.argument.css"),
    token(CODE.plain, "entity.other.attribute-name.html", "variable", "support.function", "entity.name.function"),
  ],
};
const LABELS: Record<string, string> = { html: "HTML", css: "CSS", sh: "Terminal", js: "JavaScript" };

const highlighter = await createHighlighter({
  themes: [EDITOR_THEME],
  langs: ["html", "css", "sh", "js"],
});

export function highlight(code: string, lang = "html"): string {
  return highlighter.codeToHtml(code.trim(), {
    lang: highlighter.getLoadedLanguages().includes(lang) ? lang : "text",
    theme: "whirlwind",
  });
}

/** The example itself, running, above its own code. */
const liveDemo = (html: string) =>
  `<div data-demo>${demoBoard(`<div class="flex min-h-16 flex-wrap items-center justify-center gap-3">${html}</div>`)}</div>`;

/** What a component is made of, folded away until someone wants to copy it. */
const sourcePanel = (name: string) =>
  `<details data-source><summary>The classes behind it</summary>${codePanel(highlight(componentSource(name), "css"), "CSS")}</details>`;

const LONGEST_UNBROKEN = 24;

export type Heading = { id: string; text: string; depth: number };
export type Doc = { title: string; description: string; html: string; headings: Heading[] };

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

/** Markdown whose first line is `# Title` and whose next paragraph is the page description. */
export function renderDoc(source: string, widgets: Record<string, string> = {}): Doc {
  const [, title, description, body] = /^# (.+)\r?\n\r?\n(.+)\r?\n([\s\S]*)$/.exec(source) ?? [];
  if (!title) throw new Error(`Doc must start with "# Title" and a description: ${source.slice(0, 60)}`);
  const headings: Heading[] = [];
  const marked = new Marked({
    renderer: {
      code({ text, lang: info = "" }) {
        const [lang, option] = info.split(" ");
        const panel = codePanel(highlight(text, lang), LABELS[lang]);
        return option === "demo" ? liveDemo(text) + panel : panel;
      },
      // Short code stays on one line, so an option like --watch never breaks after its dashes.
      codespan: ({ text }) => `<code${text.length <= LONGEST_UNBROKEN ? ' class="whitespace-nowrap"' : ""}>${esc(text)}</code>`,
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const text = inner.replace(/<[^>]+>/g, "");
        const id = slugify(text);
        headings.push({ id, text, depth });
        return `<h${depth} id="${id}"><a href="#${id}">${inner}</a></h${depth}>\n`;
      },
    },
  });
  const html = (marked.parse(body) as string)
    .replaceAll("<table>", '<div class="table-scroll"><table>')
    .replaceAll("</table>", "</table></div>")
    .replace(/<p>\{\{source-([\w-]+)\}\}<\/p>/g, (_, name) => sourcePanel(name))
    .replace(/<p>\{\{([\w-]+)\}\}<\/p>/g, (_, name) => {
      if (!(name in widgets)) throw new Error(`Unknown widget {{${esc(name)}}} in "${title}"`);
      return widgets[name];
    });
  return { title, description, html, headings };
}
