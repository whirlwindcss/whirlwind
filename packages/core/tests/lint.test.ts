import { describe, expect, test } from "bun:test";
import { compile } from "../src/compile";
import { definedClasses, lint } from "../src/lint";
import { classLists } from "../src/lint/class-lists";

const FULL = compile('@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;');
const BARE = compile('@import "@whirlwindcss/core";');
const messages = (source: string, compiler = FULL) => lint(source, compiler).map((problem) => problem.message);
const on = (classes: string, compiler = FULL) => messages(`<p class="${classes}">`, compiler);

describe("lint: finding class lists", () => {
  const texts = (source: string) => classLists(source).map((list) => list.text);
  test("attributes in HTML, JSX, Vue and Svelte", () => {
    expect(texts('<a class="p-1 m-1">')).toEqual(["p-1 m-1"]);
    expect(texts("<A className='p-1' />")).toEqual(["p-1"]);
    expect(texts('<A className={on ? "p-1" : "p-2"} />')).toEqual(["p-1", "p-2"]);
    expect(texts(`<a :class="[on ? 'p-1' : 'p-2', { 'm-1': x }]">`)).toEqual(["p-1", "p-2", "m-1"]);
    expect(texts('<A overlayClassName="p-1" />')).toEqual(["p-1"]);
  });
  test("helpers, with strings inside templates too", () => {
    expect(texts('cn("p-1", { "m-1": on })')).toEqual(["p-1", "m-1"]);
    expect(texts('<A className={cn("p-1", x)} />')).toEqual(["p-1"]);
    expect(texts('className={`p-1 ${on ? "m-1" : ""}`}')[1]).toBe("m-1");
  });
  test("not what is being compared or looked up, and not comments", () => {
    expect(texts('className={size === "big-one" ? "p-1" : styles["my-box"]}')).toEqual(["p-1"]);
    expect(texts('<!-- <a class="nope"> --><a class="p-1">')).toEqual(["p-1"]);
    expect(texts('const subclass = "x"; data-class="y"')).toEqual([]);
  });
  test("not a regular expression that looks for classes", () => {
    for (const pattern of ['([^"]*)', "(.*?)", "(?:p-1)", "(\\w+)"]) expect(texts(`html.match(/class="${pattern}"/g)`)).toEqual([]);
    expect(texts('html.match(/class="([^"]*)"/g); a = \'<a class="p-1">\'')).toEqual(["p-1"]);
  });
  test("comments in code", () => {
    expect(texts('cn(\n  "p-4", // don\'t\n  /* it\'s "old" */\n  // "older"\n  "m-1",\n)')).toEqual(["p-4", "m-1"]);
    expect(texts('// cn("old")\n * className="old"\ncn("p-1")')).toEqual(["p-1"]);
  });
  test("template languages, even with the same quote inside", () => {
    for (const code of [
      '<%= x ? "a" : "b" %>',
      '<?= $a ? "a" : "" ?>',
      '{% if path == "/" %}',
      '{{ x("y") }}',
      '${h > 2 ? "a" : ""}',
      "{on ? 'a' : 'b'}",
    ]) {
      const [list, ...more] = texts(`<a class="p-4 ${code} m-1">`);
      expect(more).toEqual([]);
      expect(list.replace(/\0+/, "").split(/\s+/)).toEqual(["p-4", "m-1"]);
    }
    expect(messages('<a class="p-4 {% if a %}-mt-2{% endif %}">')).toEqual([]);
    expect(messages(`el.innerHTML = '<a class="' + name + '">'`)).toEqual([]);
  });
  test("code in Alpine attributes", () => {
    expect(texts(`<a x-bind:class="open ? 'p-1' : 'p-2'">`)).toEqual(["p-1", "p-2"]);
  });
  test("not values that say something else", () => {
    expect(texts('cn(buttonVariants({ size: "icon-sm" }), t("errors.not-found"), "p-1")')).toEqual(["p-1"]);
    expect(texts('cn({ "m-1": on }, x({ className: "p-9" }), { className: "p-2" })')).toEqual(["m-1", "p-2"]);
    expect(
      texts(`cva("p-1", { variants: { size: { "icon-sm": "size-8", lg: ["p-4", on ? "a" : "b"] } },
      compoundVariants: [{ size: "icon-sm", class: "p-3" }], defaultVariants: { size: "icon-sm" } })`),
    ).toEqual(["p-1", "size-8", "p-4", "a", "b", "p-3"]);
    expect(messages('const rowClassName = "row"; el.className = "sidebar"; $(\'[class="foo-bar"]\')')).toEqual([]);
  });
  test("odd input stays quick", () => {
    const started = performance.now();
    for (const piece of ["class={", "cn(", "<style", "<!--", 'class="{{{{', "x = cn( 'a', ", 'class="a:('])
      lint(piece.repeat(15_000), BARE);
    lint(`cn(${'"p-1",'.repeat(30_000)})`, BARE);
    expect(performance.now() - started).toBeLessThan(4000);
  });
  test("a bracket or quote that never closes does not hang or crash", () => {
    for (const source of ['class="p-1', "className={cn('p-1'", "className={`p-1 ${", 'cn("'])
      expect(() => classLists(source)).not.toThrow();
  });
});

describe("lint: classes that do nothing", () => {
  test("says where, down to the column", () => {
    expect(lint('<p>\n  <b class="p-1 nope-1">', FULL)).toEqual([
      { line: 2, column: 17, level: "error", rule: "unknown-class", message: "nope-1 is not a class." },
    ]);
  });
  test("knows the names AI tools bring from other libraries", () => {
    for (const [wrong, right] of [
      ["fade-in-0", "enter-fade"],
      ["zoom-in-95", "enter-scale"],
      ["slide-in-from-top-2", "enter-fall"],
      ["animate-fade-in-up", "enter-fade enter-rise"],
      ["enter-slide-up", "enter-rise"],
      ["exit-to-bottom", "exit-fall"],
      ["flex-shrink-0", "shrink-0"],
      ["text-muted-foreground", "text-muted"],
      ["bg-primary-content", "bg-on-primary"],
      ["hover:bg-destructive/90", "hover:bg-danger/90"],
      ["btn-error", "btn-danger"],
      ["btn-outline", "btn"],
      ["form-control", "input"],
      ["form-checkbox", "checkbox"],
      ["form-radio", "radio"],
      ["range", "slider"],
      ["form-range", "slider"],
      ["file-input-bordered", "file-input"],
      ["fieldset", "field"],
      ["form-group", "field"],
    ])
      expect(on(wrong)).toEqual([`${wrong} is not a class. Use ${right}.`]);
    expect(on("animate-in")[0]).toContain("Remove it.");
    // Bootstrap has one name for both.
    expect(on("form-check-input")[0]).toContain("Use checkbox or radio.");
    expect(on("bg-opacity-50")[0]).toContain("bg-black/50");
    expect(on("sclae-105")[0]).toContain("Did you mean scale-105?");
  });
  test("says what to turn on when a theme or the components are missing", () => {
    expect(on("bg-primary", BARE)[0]).toContain("@themes light, dark;");
    expect(on("btn", BARE)[0]).toContain('@import "@whirlwindcss/core/components";');
  });
  test("names the wrong member of a group", () => {
    expect(on("hover:(p-1,nope-1)")[0]).toContain('unknown class "hover:nope-1"');
  });
  test("a name built from pieces is never found, but a template beside whole names is fine", () => {
    expect(messages("className={`p-1 bg-${color}-500`}")).toEqual([
      "bg-…-500 is put together from pieces, so its CSS is never made. Write whole class names.",
    ]);
    expect(messages("className={`p-1 ${extra}`}")).toEqual([]);
    expect(messages('<a class="p-1 {{ extra }}">')).toEqual([]);
  });
  test("leaves markers, your own classes and lone words in code alone", () => {
    expect(on("group peer group/menu js-open")).toEqual([]);
    expect(messages('<style>.hero, .a\\/b { color: red }</style><p class="hero a/b">')).toEqual([]);
    expect(lint('<p class="mine">', FULL, (name) => name === "mine")).toEqual([]);
    expect(messages('cva("p-1", { defaultVariants: { size: "large" } })')).toEqual([]);
  });
  test("reads class names out of CSS", () => {
    expect([...definedClasses('.a:hover > .b-c { width: .5rem } /* .no */ .md\\:x { content: ".no2" }')]).toEqual(["a", "b-c", "md:x"]);
  });
});

describe("lint: classes that work but could be better", () => {
  test("hover that moves the element out from under the pointer", () => {
    expect(on("hover:-translate-y-4")).toEqual([
      "hover:-translate-y-4 moves this away from the pointer, so it flickers at the edge. Put group on a wrapper and write group-hover:-translate-y-4 here.",
    ]);
    expect(on("motion-safe:hover:scale-95")[0]).toContain("write motion-safe:group-hover:scale-95 here");
    for (const name of ["scale-[0.9]", "scale-[95%]", "translate-[0_-4px]", "[translate:0_-4px]", "[scale:0.9]", "-translate-x-1/2"]) {
      expect(on(`hover:${name}`)).toHaveLength(1);
    }
    expect(on("*:hover:-translate-y-1")[0]).toContain("Give each child a wrapper");
    for (const fine of [
      "hover:-scale-x-100",
      "hover:scale-x-[-1]",
      "hover:scale-[110%]",
      "hover:[translate:0]",
      "group-hover:hover:scale-95",
      "hover:scale-105",
      "hover:translate-y-0",
      "group-hover:-translate-y-4",
      "active:scale-95",
      "hover:scale-[1.1]",
    ]) {
      expect(on(fine)).toEqual([]);
    }
  });
  test("slow, late or unplanned motion", () => {
    expect(on("transition-colors duration-700")[0]).toContain("Stay at 300ms or less.");
    expect(on("transition-colors duration-200")).toEqual([]);
    expect(on("transition-transform duration-500 ease-drawer")).toEqual([]);
    expect(on("transition-all")[0]).toContain("Name what changes");
    expect(on("ease-in")[0]).toContain("Use ease-out");
    expect(on("animate-bounce")[0]).toContain("motion-safe:animate-bounce");
    expect(on("motion-safe:animate-bounce")).toEqual([]);
  });
  test("a focus ring that is taken away", () => {
    expect(messages('<button class="outline-none">')[0]).toContain("focus-visible:ring-2");
    expect(messages('<button class="outline-none focus-visible:ring-2">')).toEqual([]);
    // A panel that only a script focuses needs no ring.
    expect(messages('<button>Open</button><div class="outline-none">')).toEqual([]);
  });
  test("text that is hard to read on its own background", () => {
    expect(on("bg-white text-gray-300")[0]).toContain("text-gray-300 on bg-white is hard to read");
    expect(on("bg-white text-gray-700")).toEqual([]);
    expect(on("bg-[#fff] text-[#eee]")[0]).toContain("needs 4.5");
    expect(on("bg-white text-gray-300")[0]).not.toContain("theme");
    // A color that cannot be measured still covers the one below it.
    for (const fine of [
      "bg-white text-black hover:bg-black/90 hover:text-white",
      "bg-white text-black hover:bg-black hover:text-white/90",
      "bg-gray-900 text-white dark:bg-white/90 dark:text-gray-900",
      "bg-white bg-[url(/a.png)] text-white",
      "bg-white text-black hover:bg-transparent hover:text-white",
    ])
      expect(on(fine)).toEqual([]);
    // Large text needs less.
    expect(on("bg-white text-gray-500 text-3xl")).toEqual([]);
  });
  test("looks at every theme, and at dark: on its own", () => {
    expect(on("bg-white text-ink")[0]).toContain("in the dark theme");
    expect(on("bg-primary text-on-primary")).toEqual([]);
    expect(on("bg-white text-black dark:bg-black dark:text-white")).toEqual([]);
    expect(on("bg-white text-black dark:bg-black dark:text-gray-900")[0]).toContain("dark:text-gray-900 on dark:bg-black");
    expect(on("bg-white text-black hover:bg-black")[0]).toContain("text-black on hover:bg-black");
  });
  test("says nothing about colors it cannot measure", () => {
    expect(on("bg-white/50 text-gray-300")).toEqual([]);
    expect(on("bg-linear-to-r from-black to-white bg-white text-gray-300")).toEqual([]);
    expect(on("text-gray-300")).toEqual([]);
  });
});
