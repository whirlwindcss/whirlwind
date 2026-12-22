<p align="center">
  <img src="https://raw.githubusercontent.com/whirlwindcss/whirlwind/main/.github/logo-light.png" alt="Whirlwind CSS" width="420">
</p>

<p align="center"><strong>The CSS framework with motion built in.</strong></p>

Use the Tailwind CSS v4 classes you know, then add entrances, exits, springs, themes and variant grouping. It all stays in your HTML.

Whirlwind is early. This is version 0.0.1, so expect gaps and changes.

## Install

You need [Bun](https://bun.com/docs/installation) 1.3 or later.

```sh
bun add -d @whirlwindcss/core
```

```css
/* app.css */
@import "@whirlwindcss/core";
@themes light, dark;
```

```sh
bunx whirlwind -i app.css -o dist/app.css --watch
```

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

## Compatibility

All 23,286 classes in Tailwind CSS 4.3.5's class list, and all 359 variants, compile to the same rules as Tailwind.

`@apply`, `@utility`, `@custom-variant`, `@variant`, `@source`, `@plugin`, `@config`, `theme()` and `--spacing()` are not supported yet, and there is no Vite or PostCSS plugin. See [compatibility](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/compatibility.md) for the full list.

## Docs

- [Installation](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/installation.md)
- [Enter and exit](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/enter-and-exit.md)
- [Icon morphs](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/icon-morphs.md)
- [Springs](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/springs.md)
- [Themes](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/themes.md)
- [Variant grouping](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/grouping.md)
- [Moving from Tailwind](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/moving-from-tailwind.md)
- [Command line](https://github.com/whirlwindcss/whirlwind/blob/main/apps/site/content/cli.md)

## License

[MIT](https://github.com/whirlwindcss/whirlwind/blob/main/LICENSE). Whirlwind is a separate project, not made by or affiliated with Tailwind Labs. Parts of it come from Tailwind CSS, also MIT, and are covered by `THIRD_PARTY_TAILWIND_LICENSE`.
