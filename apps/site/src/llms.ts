import core from "../../../packages/core/package.json";
import guide from "../../../packages/core/src/cli/guide.md" with { type: "text" };
import { GUIDES } from "./config";

const SUMMARY =
  "A CSS framework with every Tailwind CSS v4 class, plus entrances, exits, springs, icon morphs, themes, components and variant grouping as classes.";
const absolute = (text: string) => text.replace(/\]\(\/(?=[\w])/g, `](${core.homepage}/`);

/** The two files AI tools look for: a list of the pages, and every guide in one. `guides` maps a path to its Markdown. */
export function llmsFiles(guides: ReadonlyMap<string, string>): Map<string, string> {
  const text = (slug: string): string => {
    const found = guides.get(`docs/${slug}.md`);
    if (!found) throw new Error(`No Markdown for the guide "${slug}"`);
    return absolute(found.trim());
  };
  const groups = GUIDES.map(({ title, items }) => {
    const links = items.map((item) => `- [${item.title}](${core.homepage}/docs/${item.slug}.md): ${text(item.slug).split("\n\n")[1]}`);
    return `## ${title}\n\n${links.join("\n")}`;
  });
  const intro = `# Whirlwind CSS\n\n> ${SUMMARY}\n\nInstall it with \`npm install -D ${core.name}\`. The version described here is ${core.version}.`;
  const everything = GUIDES.flatMap(({ items }) => items.map((item) => text(item.slug)));
  return new Map([
    [
      "llms.txt",
      `${intro}\n\nAll of the guides in one file: ${core.homepage}/llms-full.txt\n\nPieces of a page to copy: ${core.homepage}/examples.md\n\n${groups.join("\n\n")}\n`,
    ],
    ["llms-full.txt", `${intro}\n\n${guide.replaceAll("\r\n", "\n").trim()}\n\n${everything.join("\n\n---\n\n")}\n`],
  ]);
}
