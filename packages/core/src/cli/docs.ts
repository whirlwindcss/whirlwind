import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readText } from "./shared";

export type Page = { name: string; title: string; about: string; text: string };

/** The guides ship with the package, so they always match the version installed. */
export function docsFolder(): string {
  const here = fileURLToPath(new URL(".", import.meta.url));
  const found = [join(here, "../docs"), join(here, "../../docs")].find((folder) => existsSync(folder));
  if (!found) throw new Error("The docs are missing from this copy of Whirlwind. Read them at https://whirlwindcss.com/docs/installation/");
  return found;
}

export function readPages(folder = docsFolder()): Page[] {
  return readdirSync(folder)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => {
      const text = readText(join(folder, file)).replaceAll("\r\n", "\n");
      const [heading = "", about = ""] = text.split("\n\n");
      return { name: file.slice(0, -3), title: heading.replace(/^# /, ""), about, text };
    });
}

type Section = { page: string; title: string; text: string };

const sections = (page: Page): Section[] =>
  page.text.split(/^(?=##? )/m).map((text) => {
    const title = /^#+ (.+)/.exec(text)?.[1] ?? "";
    return { page: page.name, title: title === page.title ? title : `${page.title}, ${title}`, text: text.trim() };
  });

const TITLE_WEIGHT = 5;

/** The sections that mention the most of the words asked for. A word in the title counts more. */
export function searchPages(pages: Page[], query: string, limit = 4): Section[] {
  const words = [...new Set(query.toLowerCase().match(/[\w-]{2,}/g) ?? [])];
  const score = ({ title, text }: Section) => {
    const [head, body] = [title.toLowerCase(), text.toLowerCase()];
    return words.reduce((sum, word) => sum + (head.includes(word) ? TITLE_WEIGHT : 0) + (body.includes(word) ? 1 : 0), 0);
  };
  return pages
    .flatMap(sections)
    .map((section) => ({ section, score: score(section) }))
    .filter((result) => result.score > 0)
    .sort((a, z) => z.score - a.score)
    .slice(0, limit)
    .map((result) => result.section);
}
