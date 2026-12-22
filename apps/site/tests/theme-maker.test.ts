import { describe, expect, test } from "bun:test";
import { contrast, parseColor } from "../../../packages/core/src/color";
import { compile } from "../../../packages/core/src/compile";
import { themesBody } from "../src/make-theme";
import { colorCode, DEFAULTS, fromHash, leastContrast, makeTheme, readColor, toHash, toName } from "../src/theme-maker";

const COLORS = ["#ff5a1f", "#ffee00", "#000", "#ffffff", "#808080", "#2563eb", "oklch(0.7 0.3 140)", "hsl(300 80% 40%)", "#0a0a2a"];

describe("the theme generator", () => {
  test("text can be read with any color, in both themes", () => {
    for (const color of COLORS)
      for (const tint of ["none", "some", "more"] as const) {
        const made = makeTheme({ ...DEFAULTS, color, tint });
        expect(`${color} ${tint} ${leastContrast(made) >= 4.5}`).toBe(`${color} ${tint} true`);
        expect([made.light.scheme, made.dark.scheme]).toEqual(["light", "dark"]);
      }
  });
  test("a button stands out from the dark page, however dark the color is", () => {
    for (const color of COLORS) {
      const { values } = makeTheme({ ...DEFAULTS, color }).dark;
      const read = (name: string) => parseColor(values.get(`--color-${name}`) ?? "") ?? { l: 0, c: 0, h: 0, a: 1 };
      expect(contrast(read("primary"), read("page"))).toBeGreaterThan(3);
    }
  });
  test("the CSS it shows makes the same theme", () => {
    const made = makeTheme({ color: "#ff5a1f", accent: "#0aa", tint: "more", corners: "round", pace: "brisk", name: "shop" });
    const css = compile(made.css).build(["bg-primary", "bg-surface", "bg-accent", "rounded-lg", "btn", "enter-fade"]);
    for (const { values } of [made.light, made.dark]) expect(css).toContain(`--color-surface: ${values.get("--color-surface")};`);
    expect(css).toContain("--color-primary: #ff5a1f;");
    expect(css).toContain("--radius-lg: 1rem;");
    expect(css).toContain("--ww-enter-duration: 140ms;");
    expect(made.css).toContain("@themes shop, shop-dark;");
  });
  test("says only what differs from the defaults", () => {
    expect(makeTheme({ ...DEFAULTS, tint: "none" }).css).not.toMatch(/--radius|--ww-|accent/);
  });
  test("reads the ways people write a color, and nothing else", () => {
    expect(readColor(" ff5a1f ")).toBe("#ff5a1f");
    expect(readColor("rgb(1 2 3)")).toBe("rgb(1 2 3)");
    for (const bad of ["", "red;}", "#12", "url(x)", "oklch(0.5 0.1 20 / 0.5)", "oklch(0.5, 0.2, 30)", "hsl(0,50',50)", "rgb(0/0/0)"])
      expect(readColor(bad)).toBeNull();
  });
  test("a name is safe to put in CSS, and is not one of ours", () => {
    expect(toName("My Shop!")).toBe("my-shop");
    expect(toName("9 lives")).toBe("theme-9-lives");
    expect(toName("dark")).toBe("my-dark");
    expect(toName("all")).toBe("my-all");
    expect(toName("  ")).toBe("brand");
    for (const long of ["2024 company rebrand palette v", "a company with a long long name and more"]) {
      const name = toName(long);
      expect(toName(name)).toBe(name);
      expect(name).not.toEndWith("-");
    }
  });
  test("a link keeps every choice, and a damaged one falls back", () => {
    const options = { color: "#ff5a1f", accent: "#00aaaa", tint: "more", corners: "square", pace: "gentle", name: "shop" } as const;
    expect(fromHash(toHash(options))).toEqual(options);
    expect(fromHash("#color=red;}&tint=lots&name=%3Cb%3E")).toEqual({ ...DEFAULTS, name: "b" });
  });
  test("the code is colored without letting markup through", () => {
    expect(colorCode('--a: "<b>";')).not.toContain("<b>");
  });
  test("the page script asks for nothing a browser lacks", async () => {
    const { outputs } = await Bun.build({ entrypoints: [`${import.meta.dir}/../src/client/make-theme.ts`], target: "browser" });
    expect(await outputs[0].text()).not.toMatch(/\bprocess\.|\brequire\(|node:/);
  });
  test("the page starts with a finished theme, before any script", () => {
    expect(themesBody.match(/<h1/g)).toHaveLength(1);
    const text = themesBody.replace(/<[^>]*>/g, "");
    expect(text).toContain("--color-primary: #4f46e5;");
    expect(text).toContain("@themes brand, brand-dark;");
  });
});
