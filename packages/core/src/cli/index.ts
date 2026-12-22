import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { writeGuide } from "./agents";
import { build } from "./build";
import { check } from "./check";
import { serve } from "./mcp";
import { migrate } from "./migrate";
import { fail } from "./shared";

const HELP = `whirlwind: Tailwind-compatible CSS with motion and themes

Usage
  whirlwind -i app.css -o dist/app.css [--watch] [--minify]
  whirlwind check [files]     Find classes that do nothing, and ones that could be better
  whirlwind migrate           Move a Tailwind v4 project over. Shows the changes first
  whirlwind agents            Teach AI coding tools about Whirlwind, in AGENTS.md
  whirlwind mcp               Run the MCP server for AI coding tools

Options
  -i, --input    Stylesheet to compile. Default: a file holding @import "@whirlwindcss/core";
  -o, --output   Where to write the CSS. Default: print to stdout
  -w, --watch    Rebuild when sources change
  -m, --minify   Minify the output
      --cwd      Folder to scan for class names. Default: current folder
      --ignore   For check. Names to skip, like "swiper-*,lucide"
      --write    For migrate. Make the changes
      --json     For check. Print the results as JSON
  -h, --help     Show this help
`;

async function run(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      input: { type: "string", short: "i" },
      output: { type: "string", short: "o" },
      watch: { type: "boolean", short: "w" },
      minify: { type: "boolean", short: "m" },
      cwd: { type: "string" },
      ignore: { type: "string", multiple: true },
      json: { type: "boolean" },
      write: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return console.log(HELP);
  const cwd = resolve(values.cwd ?? process.cwd());
  const [command, ...rest] = positionals;
  if (command === undefined) return build({ ...values, cwd });
  if (command === "check") {
    const ignore = (values.ignore ?? []).flatMap((list) => list.split(",")).map((name) => name.trim());
    process.exitCode = check({ cwd, input: values.input, paths: rest, ignore: ignore.filter(Boolean), json: values.json ?? false });
    return;
  }
  if (rest.length === 0 && command === "migrate") return migrate(cwd, values.write ?? false);
  if (rest.length === 0 && command === "agents") return writeGuide(cwd);
  if (rest.length === 0 && command === "mcp") return serve(cwd, values.input);
  throw new Error(`Unknown command ${positionals.join(" ")}. Run whirlwind --help to see them.`);
}

try {
  await run();
} catch (error) {
  fail(error);
  process.exitCode = 1;
}
