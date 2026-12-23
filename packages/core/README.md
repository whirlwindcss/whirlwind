<p align="center">
  <img src="https://raw.githubusercontent.com/whirlwindcss/whirlwind/main/.github/logo-light.png" alt="Whirlwind CSS" width="420">
</p>

<p align="center"><strong>The CSS framework with motion built in.</strong></p>

Use the Tailwind CSS v4 classes you know, then add entrances, exits, springs, themes and variant grouping. It all stays in your HTML. Read the docs at [whirlwindcss.com](https://whirlwindcss.com).

Whirlwind is early. This is version 0.3.0, so expect gaps and changes.

## Install

Works with Node 20.19 or Bun 1.3, and later. Using Vite? Follow the [Vite guide](https://whirlwindcss.com/docs/vite/).

```sh
npm install -D @whirlwindcss/core
```

```css
/* app.css */
@import "@whirlwindcss/core";
@themes light, dark;
```

```sh
npx @whirlwindcss/core -i app.css -o dist/app.css --watch
```

## Keep Tailwind, add the motion

Already on Tailwind CSS v4 and happy with it? Add only the motion classes. Nothing else in your project changes.

```css
@import "tailwindcss";
@import "@whirlwindcss/core/motion.css";
```

Read [Motion for Tailwind](https://whirlwindcss.com/docs/motion-for-tailwind/).

## Use it

```html
<!-- Theme colors, press feedback and a grouped hover -->
<button class="rounded-lg bg-primary px-4 py-2 text-on-primary press hover:(bg-primary/90,shadow-lg)">Save</button>

<!-- Animates in when it opens and out when it closes -->
<div popover class="enter-fade enter-scale exit-fade exit-scale">Saved</div>

<!-- Items arrive one after another -->
<ul class="stagger-30">
  <li class="enter-fade enter-rise">One</li>
  <li class="enter-fade enter-rise">Two</li>
</ul>

<!-- A spring sets the curve and the duration -->
<div class="transition-transform spring-bouncy hover:scale-110">Hover me</div>
```

## Help for AI tools

```sh
npx @whirlwindcss/core agents   # teaches your tools the right class names, in AGENTS.md
npx @whirlwindcss/core check    # finds classes that do nothing, poor contrast and slow motion
npx @whirlwindcss/core mcp      # an MCP server with both, and the docs
```

## Compatibility

All 23,286 classes in Tailwind CSS 4.3.5's class list, and all 366 variants, compile to the same rules as Tailwind.

`@plugin` and `@config` are not supported yet. See [compatibility](https://whirlwindcss.com/docs/compatibility/) for the full list.

## Docs

- [Installation](https://whirlwindcss.com/docs/installation/)
- [Vite](https://whirlwindcss.com/docs/vite/)
- [Enter and exit](https://whirlwindcss.com/docs/enter-and-exit/)
- [Icon morphs](https://whirlwindcss.com/docs/icon-morphs/)
- [Springs](https://whirlwindcss.com/docs/springs/)
- [Components](https://whirlwindcss.com/docs/components/)
- [Themes](https://whirlwindcss.com/docs/themes/)
- [Variant grouping](https://whirlwindcss.com/docs/grouping/)
- [Moving from Tailwind](https://whirlwindcss.com/docs/moving-from-tailwind/)
- [Command line](https://whirlwindcss.com/docs/cli/)
- [AI tools](https://whirlwindcss.com/docs/ai/)

## License

[MIT](https://github.com/whirlwindcss/whirlwind/blob/main/LICENSE). Whirlwind is a separate project, not made by or affiliated with Tailwind Labs. Parts of it come from Tailwind CSS, also MIT, and are covered by `THIRD_PARTY_TAILWIND_LICENSE`.
