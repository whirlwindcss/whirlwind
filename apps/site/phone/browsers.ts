import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { extname, join, normalize } from "node:path";
import { type Browser, type BrowserContextOptions, chromium, type Page, webkit } from "playwright";

export type Engine = "safari" | "chrome";
export interface Phone {
  engine: Engine;
  browser: Browser;
  url: string;
}

const DIST = join(import.meta.dirname, "../dist");
const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
};
const IPHONE: BrowserContextOptions = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true };

async function serve(): Promise<{ server: Server; url: string }> {
  const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? "/", "http://site").pathname));
    const file = join(DIST, extname(path) ? path : join(path, "index.html"));
    try {
      if (!file.startsWith(DIST)) throw new Error("outside the site");
      const body = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The test server did not start.");
  return { server, url: `http://127.0.0.1:${address.port}` };
}

/** Safari's engine is the one iPhones use. Chrome's is there to compare it with. */
export async function withPhones<T>(use: (phones: Phone[]) => Promise<T>): Promise<T> {
  const { server, url } = await serve();
  const [safari, chrome] = await Promise.all([webkit.launch(), chromium.launch()]);
  try {
    return await use([
      { engine: "safari", browser: safari, url },
      { engine: "chrome", browser: chrome, url },
    ]);
  } finally {
    await Promise.all([safari.close(), chrome.close()]);
    server.close();
  }
}

export async function visit<T>(
  phone: Phone,
  path: string,
  use: (page: Page) => Promise<T>,
  options: BrowserContextOptions = {},
): Promise<T> {
  const context = await phone.browser.newContext({ ...IPHONE, ...options });
  try {
    const page = await context.newPage();
    await page.goto(phone.url + path);
    await page.evaluate(() => document.fonts.ready);
    return await use(page);
  } finally {
    await context.close();
  }
}
