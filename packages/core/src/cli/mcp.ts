import core from "../../package.json" with { type: "json" };
import type { Compiler } from "../compile";
import { lint } from "../lint/index";
import { type Page, readPages, searchPages } from "./docs";
import { readProject } from "./project";

/** A small MCP server over stdin and stdout. The protocol is one JSON message per line. */
type Message = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
type Reply = { jsonrpc: "2.0"; id: string | number | null; result?: unknown; error?: { code: number; message: string } };
type Tool = { description: string; input: string; about: string; run: (value: string) => string };

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const INVALID_REQUEST = -32600;
const UNKNOWN_METHOD = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
const PARSE_ERROR = -32700;

export type Context = { pages: Page[]; project: () => { compiler: Compiler; isOwn: (name: string) => boolean } };

/** Only the rules for the classes asked about, without the theme, the reset and the project's own CSS. */
function cssFor(compiler: Compiler, classes: string[]): string {
  const css = compiler.build(classes);
  const layers = ["components", "utilities"].flatMap((name) => {
    const start = css.indexOf(`@layer ${name} {`);
    const end = css.indexOf("\n}", start);
    return start === -1 || end === -1 ? [] : [css.slice(start, end + 2)];
  });
  return layers.join("\n");
}

/** Checking takes longer the more there is, and the caller is waiting. */
const MAX_INPUT = 200_000;

export function tools({ pages, project }: Context): Record<string, Tool> {
  return {
    search_docs: {
      description:
        "Search the Whirlwind CSS docs. Use this before writing motion, themes or components, because the class names differ from Tailwind plugins.",
      input: "query",
      about: "What you want to build or know, such as: dialog that animates when it closes",
      run: (query) => {
        const found = searchPages(pages, query);
        if (found.length === 0) return `Nothing matches. The pages are ${pages.map((page) => page.name).join(", ")}.`;
        return found.map((section) => `From the page ${section.page}\n\n${section.text}`).join("\n\n---\n\n");
      },
    },
    read_doc: {
      description: `Read one page of the Whirlwind CSS docs. The pages are ${pages.map((page) => page.name).join(", ")}.`,
      input: "page",
      about: "The page's name",
      run: (name) => {
        const page = pages.find((option) => option.name === name);
        if (!page) throw new Error(`No page called ${name}. The pages are ${pages.map((option) => option.name).join(", ")}.`);
        return page.text;
      },
    },
    check_code: {
      description:
        "Check HTML, JSX, Vue or Svelte code. Finds classes that do nothing, text that is hard to read and motion that is too slow. Use this on every piece of interface code you write.",
      input: "code",
      about: "The code, with its class attributes",
      run: (code) => {
        const { compiler, isOwn } = project();
        const problems = lint(code, compiler, isOwn);
        if (problems.length === 0) return "No problems found.";
        return problems.map(({ line, column, level, message }) => `${line}:${column} ${level} ${message}`).join("\n");
      },
    },
    show_css: {
      description: "Show the CSS that Whirlwind CSS classes make.",
      input: "classes",
      about: "Class names with spaces between them",
      run: (text) => {
        const { compiler } = project();
        const classes = text.split(/\s+/).filter(Boolean);
        const missing = classes.filter((name) => !compiler.knows(name));
        const note = missing.length ? `These are not classes: ${missing.join(", ")}\n\n` : "";
        return note + (missing.length === classes.length ? "" : cssFor(compiler, classes));
      },
    },
  };
}

/** The answer to one message, or null when it wants none. */
export function answer(message: Message, available: Record<string, Tool>): Reply | null {
  const { id, method } = message;
  const params = message.params ?? {};
  if ("result" in message || "error" in message) return null;
  if (typeof method !== "string") return { jsonrpc: "2.0", id: id ?? null, error: { code: INVALID_REQUEST, message: "Not a request" } };
  if (id === undefined || id === null) return null;
  const reply = (result: unknown): Reply => ({ jsonrpc: "2.0", id, result });
  const refuse = (code: number, text: string): Reply => ({ jsonrpc: "2.0", id, error: { code, message: text } });

  if (method === "ping") return reply({});
  if (method === "initialize") {
    const asked = String(params.protocolVersion);
    return reply({
      protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
      capabilities: { tools: {} },
      serverInfo: { name: "whirlwind", version: core.version },
    });
  }
  if (method === "tools/list") {
    return reply({
      tools: Object.entries(available).map(([name, tool]) => ({
        name,
        description: tool.description,
        inputSchema: { type: "object", properties: { [tool.input]: { type: "string", description: tool.about } }, required: [tool.input] },
        annotations: { readOnlyHint: true },
      })),
    });
  }
  if (method !== "tools/call") return refuse(UNKNOWN_METHOD, `Unknown method ${method}`);
  const name = String(params.name);
  const tool = Object.hasOwn(available, name) ? available[name] : undefined;
  const value = (params.arguments as Record<string, unknown> | undefined)?.[tool?.input ?? ""];
  if (!tool) return refuse(INVALID_PARAMS, `Unknown tool ${name}`);
  if (typeof value !== "string") return refuse(INVALID_PARAMS, `${name} needs ${tool.input}, as text`);
  if (value.length > MAX_INPUT) return refuse(INVALID_PARAMS, `That is too long. Send at most ${MAX_INPUT} characters.`);
  try {
    return reply({ content: [{ type: "text", text: tool.run(value) }] });
  } catch (error) {
    // The model reads this and can put it right, so it is a result and not a failure of the server.
    return reply({ content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }], isError: true });
  }
}

/** The answer to one line of input. */
export function answerLine(line: string, available: Record<string, Tool>): Reply | null {
  let message: unknown;
  try {
    message = JSON.parse(line);
  } catch {
    return { jsonrpc: "2.0", id: null, error: { code: PARSE_ERROR, message: "Not valid JSON" } };
  }
  if (typeof message !== "object" || message === null) {
    return { jsonrpc: "2.0", id: null, error: { code: INVALID_REQUEST, message: "Not a request" } };
  }
  try {
    return answer(message, available);
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    return { jsonrpc: "2.0", id: (message as Message).id ?? null, error: { code: INTERNAL_ERROR, message: text } };
  }
}

/** Runs until the other side closes stdin. The project is read again each time, so it is never out of date. */
export async function serve(cwd: string, input?: string): Promise<void> {
  const available = tools({ pages: readPages(), project: () => readProject(cwd, input) });
  const respond = (line: string) => {
    const reply = line.trim() === "" ? null : answerLine(line, available);
    if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
  };
  // Not node:readline, which also ends a line at U+2028, and that can be inside a message.
  let rest = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop() ?? "";
    lines.forEach(respond);
  }
  respond(rest);
}
