# Whirlwind

A CSS framework built for Bun. It reads Tailwind CSS v4 class names and prints the same CSS, so existing code moves over with no changes. On top of that, it adds what Tailwind leaves to plugins: motion, responsive images, fluid type and tools for AI agents.

```css
/* app.css */
@import "@whirlwindcss/core";
```

```sh
bunx whirlwind -i app.css -o dist/app.css --watch
```

## Why

TypeScript kept JavaScript and added what it was missing. Whirlwind treats Tailwind the same way: every Tailwind class works as written, and the new classes extend the same vocabulary rather than replacing it.

## Compatibility

Every change is checked against Tailwind CSS 4.3.5 itself. Each class is compiled by both engines and the rules are compared byte for byte.

```sh
bun run --cwd packages/core parity              # curated scoreboard
bun packages/core/tests/coverage.ts             # Tailwind's full class list
bun packages/core/tests/variant-coverage.ts     # every variant
```

## Repo

```
packages/core          engine, CLI, theme and preflight
  src/candidate.ts      class name parser
  src/variants.ts       hover:, md:, group-*, @container, ...
  src/utilities/        one file per utility family
  src/compile.ts        sort, merge, print
  src/scan.ts           finds class names in source files
  tests/                parity oracle, coverage and benchmarks
```

## Roadmap: what Whirlwind adds

**Motion**, built on the house rules: UI motion under 300 ms; ease-out for enter and exit; exits faster than entrances; scale from 0.95, never 0; only transform and opacity animate; reduced motion turns everything off.

- `enter-fade`, `enter-rise`, `enter-scale`, `exit-*`: entrance and exit presets that use `@starting-style`, with no JavaScript.
- `press`: scale to 0.97 while active, only where hover and fine pointers exist.
- `stagger-*`: child delays from one class on the parent.
- `spring-*`: spring easings rendered to `linear()` curves at build time.
- `scroll-reveal`, `scroll-progress`: scroll-driven animations with fallbacks.
- `view-transition-*`: names and timing for the View Transitions API.

**Responsive**

- `text-fluid-*`, `p-fluid-*`: clamp() type and spacing between two breakpoints.
- Container-first layout helpers.

**Images**

- `img-*` utilities for aspect, focus point and blur-up placeholders.
- A Bun plugin that resizes and converts images referenced in CSS.

**Speed**

- Incremental rebuilds that compile only changed classes, benchmarked against Tailwind on real projects.
- A native Bun bundler plugin and dev server integration.

**AI-native**

- `llms.txt` and an MCP server that answer "what class does X" from the real engine.
- `whirlwind lint`: unknown classes, conflicting classes and off-scale values, with fixes.

## License

MIT. The theme, preflight, property order and two small helpers come from Tailwind CSS (MIT); see `THIRD_PARTY_TAILWIND_LICENSE`.
