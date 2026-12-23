import { describe, expect, test } from "bun:test";
import { header } from "../src/header";

/** The links and buttons inside the element that starts with `open`, as "href label" or "button label". */
function items(html: string, open: string, close: string): string[] {
  const start = html.indexOf(open);
  if (start < 0) throw new Error(`No ${open} in the header`);
  const inside = html.slice(start, html.indexOf(close, start));
  return [...inside.matchAll(/<(a|button)\b([^>]*)>(.*?)<\/\1>/gs)].map(([, tag, attributes, content]) => {
    const href = attributes.match(/href="([^"]*)"/)?.[1] ?? tag;
    return `${href} ${content.replace(/<[^>]*>/g, "").trim()}`;
  });
}

const PAGES = ["/docs/installation/ Docs", "/docs/classes/ Classes", "/templates/ Templates"];
const GOODIES = ["/examples/ Examples", "/play/ Playground", "/themes/ Themes"];

describe("the header", () => {
  test("has three links, then Goodies with the rest", () => {
    expect(items(header(), '<nav aria-label="Main"', "</nav>")).toEqual([...PAGES, "button Goodies", ...GOODIES]);
  });
  test("shows every link at once on a phone", () => {
    expect(items(header(), '<nav popover id="site-menu"', "</nav>").slice(0, 6)).toEqual([...PAGES, ...GOODIES]);
  });
  test("lights up Goodies on the pages inside it, and nowhere else", () => {
    const isLit = (html: string) => /<button[^>]*popovertarget="goodies"[^>]*class="[^"]*(?<![:-])\btext-ink\b/.test(html);
    for (const section of ["examples", "play", "themes"] as const) expect([section, isLit(header(section))]).toEqual([section, true]);
    for (const section of [undefined, "docs", "classes", "templates"] as const)
      expect([section, isLit(header(section))]).toEqual([section, false]);
  });
  test("marks the current page once in each menu", () => {
    for (const section of ["docs", "templates", "themes"] as const) expect(header(section).match(/aria-current="true"/g)).toHaveLength(2);
    expect(header()).not.toContain("aria-current");
  });
});
