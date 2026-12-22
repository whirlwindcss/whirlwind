import { docUrl, NAV } from "./html";
import type { Heading } from "./markdown";
import { MOTION_NOTES } from "./motion-notes";
import type { ReferencePage, ReferenceRow } from "./reference";
import { COPY_ICONS, esc, KICKER, movingArrow, SECONDARY } from "./ui";

const nav = (current: string) =>
  NAV.map(
    (group) => `<div>
      <p class="${KICKER} text-muted">${group.title}</p>
      <ul class="mt-3 border-l border-line">${group.items
        .map(({ slug, title }) => {
          const active = slug === current;
          const tone = active ? "border-ink text-ink" : "border-transparent text-muted hover:(border-line-strong,text-ink)";
          return `<li><a href="${docUrl(slug)}"${active ? ' aria-current="page"' : ""} class="-ml-px flex min-h-11 items-center border-l pl-4 text-sm lg:min-h-8 ${tone}">${title}</a></li>`;
        })
        .join("")}</ul>
    </div>`,
  ).join("");

const outline = (headings: Heading[]) =>
  headings.length < 2
    ? ""
    : `<nav aria-label="On this page" class="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto pt-10 pb-10"><p class="${KICKER} text-muted">On this page</p><ul class="mt-3 border-l border-line">${headings
        .map(
          (h) =>
            `<li><a href="#${h.id}" class="-ml-px flex min-h-8 items-center border-l border-transparent text-sm text-muted hover:(border-line-strong,text-ink) ${h.depth > 2 ? "pl-8" : "pl-4"}">${h.text}</a></li>`,
        )
        .join("")}</ul></nav>`;

function pager(current: string): string {
  const all = NAV.flatMap((group) => group.items);
  const at = all.findIndex((item) => item.slug === current);
  const link = (item: (typeof all)[number] | undefined, label: string, align: string) =>
    item
      ? `<a href="${docUrl(item.slug)}" class="group block py-2 ${align}"><span class="block text-sm text-muted">${label}</span><span class="font-medium underline-offset-4 group-hover:underline">${item.title}</span></a>`
      : "<span></span>";
  return `<nav aria-label="Previous and next page" class="mt-16 flex justify-between gap-6 border-t border-line pt-6">${link(all[at - 1], "Previous", "")}${link(all[at + 1], "Next", "text-right")}</nav>`;
}

/** The guide as Markdown, for pasting into an editor or an assistant. */
const copyPage = (slug: string) =>
  `<button type="button" data-copy-page="/docs/${slug}.md" class="${SECONDARY} mt-6"><span data-swap>${COPY_ICONS}</span>Copy as Markdown</button>`;

export function docLayout(
  slug: string,
  doc: { title: string; description: string; headings: Heading[]; content: string; markdown?: boolean },
): string {
  const group = NAV.find(({ items }) => items.some((item) => item.slug === slug));
  return `<div class="mx-auto grid max-w-[100rem] lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)_18rem]">
  <details class="border-b border-line lg:hidden"><summary class="px-4 py-3.5 text-sm font-medium sm:px-6">All pages</summary><nav aria-label="Docs" class="flex flex-col gap-8 px-4 pt-2 pb-8 sm:px-6">${nav(slug)}</nav></details>
  <aside class="hidden border-r border-line lg:block"><nav aria-label="Docs" class="sticky top-14 flex max-h-[calc(100dvh-3.5rem)] flex-col gap-8 overflow-y-auto px-6 py-8">${nav(slug)}</nav></aside>
  <main id="main" class="w-full min-w-0 max-w-[52rem] px-4 pt-10 pb-24 sm:px-6 lg:px-12">
    <p class="${KICKER} text-muted">${group?.title ?? ""}</p>
    <h1 class="mt-2 text-3xl font-medium tracking-tight text-balance">${doc.title}</h1>
    <p class="mt-6 text-base/7 text-pretty text-muted">${doc.description}</p>
    ${doc.markdown ? copyPage(slug) : ""}
    <div class="mt-10">${doc.content}</div>
    ${pager(slug)}
  </main>
  <aside class="hidden px-6 xl:block">${outline(doc.headings)}</aside>
</div>`;
}

/** Longer CSS stays folded, so a page of classes can be skimmed. */
const LINES_SHOWN = 6;

function styles(css: string): string {
  const pre = `<pre class="font-mono text-xs/5 break-words whitespace-pre-wrap text-ink">${esc(css)}</pre>`;
  const lines = css.split("\n").length;
  if (lines <= LINES_SHOWN) return pre;
  return `<details><summary class="py-0.5 text-xs/5 text-muted hover:text-ink">Show ${lines} lines of CSS</summary><div class="mt-2">${pre}</div></details>`;
}

const row = ({ name, css }: ReferenceRow) => {
  const note = MOTION_NOTES[name];
  return `<tr id="${esc(name)}" class="block border-b border-line py-2.5 target:bg-surface sm:table-row"><td class="block py-0.5 pr-4 align-top font-mono text-xs/5 font-medium break-words text-link sm:(table-cell,w-56,py-2.5)">${esc(name)}</td><td class="block align-top sm:(table-cell,py-2.5)">${note ? `<p class="mb-1 text-sm/5 text-ink">${note}</p>` : ""}${styles(css)}</td></tr>`;
};

const table = (rows: ReferenceRow[]) =>
  `<table class="w-full text-left text-sm"><thead class="max-sm:sr-only"><tr class="border-b border-line-strong"><th class="py-3 font-semibold">Class</th><th class="py-3 font-semibold">What it does</th></tr></thead><tbody>${rows.map(row).join("")}</tbody></table>`;

export function referenceContent(ref: ReferencePage): { content: string; headings: Heading[] } {
  const valued = {
    id: "with-a-value",
    text: "Classes that take a value",
    rows: ref.valued.flatMap((group) => group.rows),
    note: "A few examples of each. Other values work the same way, and square brackets take any value of your own.",
  };
  const fixed = { id: "fixed-classes", text: "Fixed classes", rows: ref.fixed, note: "These are written exactly one way." };
  // Entrances and exits are what people come to the motion page for.
  const order = ref.slug === "whirlwind-motion" ? [fixed, valued] : [valued, fixed];
  const sections = order.filter((section) => section.rows.length > 0);
  return {
    headings: sections.map(({ id, text }) => ({ id, text, depth: 2 })),
    content: sections
      .map(
        (section) =>
          `<section class="mt-10"><h2 id="${section.id}" class="text-xl font-semibold tracking-tight">${section.text}</h2><p class="mt-2 mb-5 text-pretty text-muted">${section.note}</p>${table(section.rows)}</section>`,
      )
      .join(""),
  };
}

const samples = ({ samples: names }: ReferencePage) =>
  names.map((name) => `<code class="font-mono text-xs/5 text-link">${esc(name)}</code>`).join("");

export const classesOverview = (reference: ReferencePage[]): string =>
  `<ul class="border-t border-line">${reference
    .map(
      (ref) =>
        `<li class="border-b border-line"><a href="${docUrl(`classes/${ref.slug}`)}" class="group block py-5"><span class="flex items-center gap-2 font-semibold">${ref.title}${movingArrow}</span><span class="mt-1 block text-pretty text-muted">${ref.intro}</span><span class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">${samples(ref)}</span></a></li>`,
    )
    .join("")}</ul>`;
