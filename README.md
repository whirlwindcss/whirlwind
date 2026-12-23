<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.png">
    <img src=".github/logo-light.png" alt="Whirlwind CSS" width="420">
  </picture>
</p>

<p align="center"><strong>The CSS framework with motion built in.</strong></p>

<p align="center">Use the Tailwind classes you know, then add entrances, exits, springs and themes. It all stays in your HTML.</p>

<p align="center"><a href="https://whirlwindcss.com">Website</a> · <a href="https://whirlwindcss.com/docs/installation/">Docs</a> · <a href="https://whirlwindcss.com/docs/classes/">Classes</a> · <a href="https://whirlwindcss.com/docs/themes/">Themes</a></p>

<p align="center">
  <a href="https://www.npmjs.com/package/@whirlwindcss/core"><img src="https://img.shields.io/npm/v/@whirlwindcss/core" alt="npm version"></a>
  <a href="https://github.com/whirlwindcss/whirlwind/actions/workflows/ci.yml"><img src="https://github.com/whirlwindcss/whirlwind/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

> [!NOTE]
> Whirlwind is early. This is version 0.3.0, so expect gaps and changes. See [what is not supported yet](#compatibility).

## Install

Works with Node 20.19 or Bun 1.3, and later. Using Vite? Follow the [Vite guide](https://whirlwindcss.com/docs/vite/).

```sh
npm install -D @whirlwindcss/core
```

Create `app.css`. The second line turns on a light and a dark theme.

```css
@import "@whirlwindcss/core";
@themes light, dark;
```

Build it, then link `dist/app.css` from your page.

```sh
npx @whirlwindcss/core -i app.css -o dist/app.css --watch
```

For production, swap `--watch` for `--minify`. The [installation guide](https://whirlwindcss.com/docs/installation/) has a full page to start from.

Or try it first in the [playground](https://whirlwindcss.com/play/), with nothing to install.

## Keep Tailwind, add the motion

Already on Tailwind CSS v4 and happy with it? Add only the motion classes. Nothing else in your project changes.

```css
@import "tailwindcss";
@import "@whirlwindcss/core/motion.css";
```

Read [Motion for Tailwind](https://whirlwindcss.com/docs/motion-for-tailwind/).

## What you get

### Motion

Entrances, exits, press feedback, icon morphs, folding, scroll reveals, stagger and springs are all classes.

```html
<!-- Fades and scales in when it opens, and out when it closes -->
<div popover class="enter-fade enter-scale exit-fade exit-scale">Saved</div>

<!-- Shrinks a little while held down -->
<button class="press">Save</button>

<!-- Swaps the first icon for the second when pressed is true -->
<button class="morph" aria-label="Play" aria-pressed="false">
  <svg><!-- play --></svg>
  <svg><!-- pause --></svg>
</button>

<!-- Each item arrives 30ms after the one before it -->
<ul class="stagger-30">
  <li class="enter-fade enter-rise">One</li>
  <li class="enter-fade enter-rise">Two</li>
</ul>

<!-- Opens and closes to the height of its content -->
<div class="fold" hidden><div>…</div></div>

<!-- Fades up into place as it scrolls into view -->
<section class="scroll-reveal">…</section>

<!-- A spring sets the curve and the duration -->
<div class="transition-transform spring-bouncy hover:scale-110">Hover me</div>
```

With reduced motion turned on, fades stay and movement stops.

Read more about [enter and exit](https://whirlwindcss.com/docs/enter-and-exit/), [press and stagger](https://whirlwindcss.com/docs/press-and-stagger/), [icon morphs](https://whirlwindcss.com/docs/icon-morphs/) and [springs](https://whirlwindcss.com/docs/springs/).

### Components

Buttons, dialogs, menus and more as single classes. They are off until you import them, and they need no JavaScript.

```css
@import "@whirlwindcss/core";
@import "@whirlwindcss/core/components";
@themes light, dark;
```

```html
<button class="btn btn-primary">Save</button>

<!-- Any other class wins, so nothing is hard to restyle -->
<button class="btn btn-primary rounded-full px-8">Save</button>
```

See all the [components](https://whirlwindcss.com/docs/components/).

### Help for AI tools

AI coding tools know Tailwind, but they guess at anything newer. These are free and need no account.

```sh
npx @whirlwindcss/core agents   # teaches your tools the right class names, in AGENTS.md
npx @whirlwindcss/core check    # finds classes that do nothing, poor contrast and slow motion
npx @whirlwindcss/core mcp      # an MCP server with both, and the docs
```

Read more about [AI tools](https://whirlwindcss.com/docs/ai/).

### Themes

There are 14 built-in themes. To make your own, one color is enough and Whirlwind works out the rest.

```css
@import "@whirlwindcss/core";
@themes light, dark, brand;

@theme "brand" {
  --color-primary: #ff5a1f;
}
```

Every theme fills in the same color names, so one set of classes suits all of them. Set `data-theme` on the page or on any element to switch.

```html
<article data-theme="brand" class="border border-line bg-surface p-6 text-ink">
  <button class="bg-primary px-4 py-2 text-on-primary">Save</button>
</article>
```

Read more about [themes](https://whirlwindcss.com/docs/themes/).

### Variant grouping

Write a variant once and put everything it applies to in parentheses.

```html
<!-- before -->
<button class="hover:bg-sky-600 hover:text-white hover:scale-105">Save</button>

<!-- after -->
<button class="hover:(bg-sky-600,text-white,scale-105)">Save</button>
```

The CSS is the same as writing each class out. Read more about [grouping](https://whirlwindcss.com/docs/grouping/).

### The Tailwind classes you know

Tailwind CSS v4 classes keep their names, and so does your `@theme` block.

```html
<div class="mx-auto grid max-w-4xl gap-4 p-6 md:grid-cols-2 dark:bg-slate-900">
```

If your project does not use the features listed below, [moving over](https://whirlwindcss.com/docs/moving-from-tailwind/) means changing the import and the build command.

## Compatibility

Whirlwind compiles each class with its own engine and with Tailwind CSS 4.3.5, then compares the rules byte for byte. CI runs both checks on every pull request.

| Check                      | Result                     |
| -------------------------- | -------------------------- |
| Tailwind's full class list | 23,286 of 23,286 identical |
| Every variant              | 359 of 359 identical       |

Not supported yet

- `@plugin` and `@config`, so JavaScript plugins and config files are not loaded
- Options on `@theme` other than `inline`, and on the import, such as `prefix()`

The [compatibility page](https://whirlwindcss.com/docs/compatibility/) says what happens today with each one.

## Working on Whirlwind

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md). Other ways to support the project are in [SPONSORS.md](SPONSORS.md), and what changed in each version is in [CHANGELOG.md](CHANGELOG.md).

```sh
bun install
bun test                       # all tests
bunx biome check .             # lint and formatting
bunx tsc --noEmit -p .         # types
bun run --cwd apps/site dev    # the site, at http://localhost:4321
```

These compare the engine with Tailwind. The full class list takes a few minutes.

```sh
bun run parity                               # a quick, hand-picked set
bun packages/core/tests/variant-coverage.ts  # every variant
bun packages/core/tests/coverage.ts          # the full class list
```

```
packages/core       the engine and the whirlwind command
  src/utilities     classes, one file per family
  src/themes        built-in themes, and working one out from a color
  src/motion        spring curves
  tests             tests and the comparison with Tailwind
apps/site           homepage, docs and class reference
apps/demo           a small demo page
```

## Roadmap

- The Tailwind directives and functions still missing
- More components
- View transitions
- An optional JavaScript package for springs you can interrupt and exits for removed elements
- Fluid type and spacing, and image utilities
- A Bun bundler plugin and faster rebuilds
- An editor extension that suggests the new class names

## License

[MIT](LICENSE). Whirlwind is a separate project, not made by or affiliated with Tailwind Labs. Parts of it come from Tailwind CSS, also MIT, and are covered by [THIRD_PARTY_TAILWIND_LICENSE](THIRD_PARTY_TAILWIND_LICENSE).
