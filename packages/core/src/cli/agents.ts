import { existsSync, lstatSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import core from "../../package.json" with { type: "json" };
import { type Page, readPages } from "./docs";
import guide from "./guide.md" with { type: "text" };
import { readText } from "./shared";

const START = "<!-- whirlwind:start -->";
const END = "<!-- whirlwind:end -->";

/** What an AI coding tool needs to know, with a list of the docs to open for the rest. */
export function agentGuide(pages: Page[], folder: string): string {
  const list = pages.map(({ name, title, about }) => `- \`${folder}/${name}.md\` ${title}. ${about}`).join("\n");
  return `## Whirlwind CSS\n\n${guide.replaceAll("\r\n", "\n").trim()}\n\n### Docs\n\nOpen the one you need before you write the code.\n\n${list}\n`;
}

/** Where a marker stands alone on its line. One mentioned in a sentence is not ours. */
const lineOf = (text: string, marker: string): number => {
  const match = new RegExp(`^[ \\t]*${marker}[ \\t]*\\r?$`, "m").exec(text);
  return match ? match.index + match[0].indexOf(marker) : -1;
};

/** `text` with our part replaced, or added at the end. Everything else stays exactly as it was. */
export function withGuide(text: string, content: string): string {
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const block = `${START}\n${content.trim()}\n${END}`.replaceAll("\n", newline);
  const start = lineOf(text, START);
  const end = lineOf(text, END);
  if ((start === -1) !== (end === -1) || end < start) {
    throw new Error(`AGENTS.md needs ${START} and then ${END}, or neither. Fix that and run this again.`);
  }
  if (start !== -1) return text.slice(0, start) + block + text.slice(end + END.length);
  return text.trim() === "" ? block + newline : `${text.trimEnd()}${newline}${newline}${block}${newline}`;
}

const INSTALLED = "node_modules/@whirlwindcss/core/docs";

/** The docs in this project's packages, or in a folder above it. Without them, the ones on the website. */
function docsPath(cwd: string): string {
  let up = "";
  for (let folder = cwd; ; folder = dirname(folder)) {
    if (existsSync(join(folder, INSTALLED))) return up + INSTALLED;
    if (folder === dirname(folder)) return `${core.homepage}/docs`;
    up += "../";
  }
}

/** The file's exact text, or nothing when there is none. Refuses what it could not write back unharmed. */
function readNotes(file: string): string {
  if (!lstatSync(file, { throwIfNoEntry: false })) return "";
  if (lstatSync(file).isSymbolicLink()) throw new Error("AGENTS.md is a link to another file. Add the guide to that one yourself.");
  const text = readFileSync(file, "utf8");
  if (/[\0\uFFFD]/.test(text)) throw new Error("AGENTS.md is not saved as UTF-8. Save it as UTF-8 and run this again.");
  return text;
}

/** Writes the guide into AGENTS.md, which most AI coding tools read. */
export function writeGuide(cwd: string): void {
  const file = join(cwd, "AGENTS.md");
  const before = readNotes(file);
  const after = withGuide(before, agentGuide(readPages(), docsPath(cwd)));
  if (after === before) {
    console.log("AGENTS.md is already up to date.");
    return;
  }
  writeFileSync(file, after);
  console.log(`${before === "" ? "Created" : "Updated"} AGENTS.md. Run this again after you update Whirlwind.`);
  const claude = join(cwd, "CLAUDE.md");
  if (existsSync(claude) && !readText(claude).includes("AGENTS.md")) {
    console.log("Claude Code reads CLAUDE.md. Add a line there that says @AGENTS.md so it reads this too.");
  }
}
