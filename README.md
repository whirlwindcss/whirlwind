# Whirlwind

A CSS framework built for Bun. It reads Tailwind CSS v4 class names and prints the same CSS, so existing code moves over with no changes. On top of that, it adds what Tailwind leaves to plugins: motion, themes and variant grouping. Responsive images, fluid type and tools for AI agents are planned.

```css
/* app.css */
@import "@whirlwindcss/core";
```

```sh
bunx whirlwind -i app.css -o dist/app.css --watch
```

## Why

TypeScript kept JavaScript and added what it was missing. Whirlwind treats Tailwind the same way: every Tailwind class works as written, and the new classes extend the same vocabulary rather than replacing it.

## What it adds

### Variant grouping

```html
<!-- Tailwind -->
<button class="hover:bg-sky-600 hover:text-white hover:scale-105 md:px-6 md:py-3">
<!-- Whirlwind -->
<button class="hover:(bg-sky-600,text-white,scale-105) md:(px-6,py-3)">
```

One class, commas, no spaces, no build-time rewrite, so it works in plain HTML, in strings built at runtime and in any framework. Groups nest (`md:(p-4,hover:(bg-sky-500,text-white))`), variants stack (`md:dark:(flex,gap-2)`), commas inside brackets stay put (`md:(grid-cols-[1fr,auto],gap-4)`), and a trailing `!` makes every member important. The CSS is exactly what the classes written out would produce, in the same cascade order. A typo drops the whole group, and the CLI says what to fix: `unknown class "hover:sclae-105", did you mean "hover:scale-105"?`

### Motion

The rules behind every class: UI motion stays short and eases out; exits are faster than entrances; things scale from 0.95, never 0; only opacity, transforms and blur move; `prefers-reduced-motion` keeps the fades and drops everything that moves.

| Class                                                    | What it does                                                             |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| `enter-{fade,rise,fall,from-left,from-right,scale,blur}` | Entrance from `@starting-style`. Combine them: `enter-fade enter-rise`.  |
| `exit-{fade,rise,fall,to-left,to-right,scale,blur}`      | Exit for a closing popover, dialog, `[hidden]` or `data-state="closed"`. |
| `press`                                                  | Scales to 0.97 while pressed.                                            |
| `stagger-{ms}`                                           | Delays each child after the first: `stagger-30`.                         |
| `spring`, `spring-{soft,snappy,bouncy}`                  | Spring easing as a `linear()` curve, with its duration.                  |
| `spring-bouncy/500`, `spring-[0.3,400ms]`                | A preset with its own duration, or any bounce (0 to 0.9) and duration.   |
| `{enter,exit}-distance-*`, `--ww-*-duration`             | Tune distance and timing.                                                |

Springs are described by bounce (0 settles with no overshoot) and duration, and presets live in the theme, so one block retunes a whole site:

```css
@theme {
  --spring-bouncy: 0.25;
  --spring-bouncy--duration: 250ms;
  --spring-wobbly: 0.5; /* adds spring-wobbly; a new preset needs both lines */
  --spring-wobbly--duration: 600ms;
}
```

What CSS cannot do, so you know before you reach for it: an element a framework removes from the page has no closed state to animate, and a CSS spring that is interrupted restarts its curve rather than keeping its velocity. Both belong to the optional JavaScript package on the roadmap.

### Themes

```css
@import "@whirlwindcss/core";
@themes light, dark, brand; /* or: @themes all; */

@theme "brand" {
  --color-primary: #ff5a1f; /* one color is enough, the rest is worked out */
}
```

Every theme fills in the same colors (`bg-page`, `text-ink`, `border-line`, `bg-primary`, `text-on-primary` and more). The first theme is the default, the device's dark or light setting picks its counterpart, and `data-theme="brand"` on the page or on any element switches. `dark:` follows. Text colors that are worked out meet WCAG AA, and tests check it for all 14 built-in themes.

## Compatibility

Every change is checked against Tailwind CSS 4.3.5 itself. Each class is compiled by both engines and the rules are compared byte for byte. CI runs the first two on every pull request.

| Check                            | Result                    |
| -------------------------------- | ------------------------- |
| Tailwind's full class list       | 23,286 / 23,286 identical |
| Every variant                    | 359 / 359 identical       |
| A real project, whole stylesheet | identical, same order     |

```sh
bun run --cwd packages/core parity              # curated scoreboard
bun packages/core/tests/coverage.ts             # Tailwind's full class list
bun packages/core/tests/variant-coverage.ts     # every variant
```

Not yet supported: Tailwind's stylesheet directives (`@apply`, `@utility`, `@custom-variant`, `@variant`, `@source`, `@plugin`) and the `theme()` and `--spacing()` functions. Until they land, projects that use them are not drop-in.

## Repo

```
packages/core          engine, CLI, theme and preflight
  src/candidate.ts      class name parser
  src/variants.ts       hover:, md:, group-*, @container, ...
  src/utilities/        one file per utility family
  src/themes/           built-in themes, and working one out from a few colors
  src/compile.ts        sort, merge, print
  src/scan.ts           finds class names in source files
  src/group.ts          variant grouping
  src/motion/spring.ts  springs as linear() curves
  tests/                parity oracle, coverage and benchmarks
apps/demo               v0.1 demo page, built with Whirlwind
apps/site               homepage, docs and class reference (bun run --cwd apps/site dev)
```

## Roadmap

**Compatibility first**

- `@apply`, `@utility`, `@custom-variant`, `@variant`, `@source`, `theme()`, `--spacing()`.
- Run Tailwind's own test suite against the engine.
- A fair end-to-end benchmark against the Tailwind CLI, scanning included.

**Motion**

- `scroll-reveal`, `scroll-progress`, parallax: scroll-driven animations with a static fallback.
- `view-transition-*`: names and timing for the View Transitions API.
- An optional JavaScript package: exits for removed elements, interruptible springs, tilt and magnetic pull.

**Responsive**

- `text-fluid-*`, `p-fluid-*`: clamp() type and spacing between two breakpoints.
- Container-first layout helpers.

**Images**

- `img-*` utilities for aspect, focus point and blur-up placeholders.
- A Bun plugin that resizes and converts images referenced in CSS.

**Speed**

- Incremental rebuilds that compile only changed classes, benchmarked against Tailwind on real projects.
- A native Bun bundler plugin and dev server integration.

**Recipes**

- Recipes: a named set of classes with variants such as size and tone, in a lower layer so passed classes always win.

**AI-native and tooling**

- A machine-readable spec of every class, `llms.txt` and an MCP server, answered by the real engine.
- `whirlwind lint` and a formatter: sort, group, shorten, and flag conflicts and accessibility problems.
- `whirlwind migrate`: moves a Tailwind project over and groups its long class strings.
- An editor extension with autocomplete and live previews of springs.

## License

MIT. The theme, preflight, property order and two small helpers come from Tailwind CSS (MIT); see `THIRD_PARTY_TAILWIND_LICENSE`.
